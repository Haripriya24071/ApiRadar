import json
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
import httpx
import yaml
from deepdiff import DeepDiff
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.api_catalog import APICatalog
from models.openapi_snapshot import OpenAPISnapshot

async def fetch_spec(url: str) -> Optional[dict]:
    try:
        async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
            response = await client.get(url)
            response.raise_for_status()
            text = response.text

            if url.endswith(".yaml") or url.endswith(".yml"):
                return yaml.safe_load(text)
            
            # Try parsing JSON first
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                # Fallback to YAML if JSON decode fails
                return yaml.safe_load(text)
    except Exception as e:
        print(f"Error fetching OpenAPI spec from {url}: {e}")
        return None

def classify_diff(change_type: str, path: str) -> str:
    path_lower = path.lower()
    # DeepDiff represents changes inside JSON arrays (including OpenAPI's
    # required-property arrays) as set_item_added/set_item_removed.
    if change_type in {"dictionary_item_removed", "set_item_removed"} and "paths" in path_lower:
        return "CRITICAL"
    if change_type in {"dictionary_item_removed", "dictionary_item_added", "set_item_added"} and "required" in path_lower:
        return "CRITICAL"
    if change_type == "type_changes" and "schema" in path_lower:
        return "WARNING"
    if change_type == "values_changed" and "deprecated" in path_lower:
        return "WARNING"
    if change_type in {"dictionary_item_added", "set_item_added"} and "paths" in path_lower:
        return "INFO"
    return "INFO"

def _extract_readable_target(path_str: str) -> str:
    import re
    parts = re.findall(r"\['([^']+)'\]", path_str)
    if parts:
        # Join up to 3 meaningful segments (e.g. paths -> /v1/charges -> get)
        meaningful = [p for p in parts if p not in {"paths", "components", "schemas", "properties"}]
        if meaningful:
            return " › ".join(meaningful[:3])
        return " › ".join(parts[:3])
    return path_str[:120]


def _humanize_diff(api_name: str, change_type: str, path_str: str, severity: str) -> tuple[str, str]:
    target = _extract_readable_target(path_str)
    path_lower = path_str.lower()
    if change_type in {"dictionary_item_removed", "set_item_removed"}:
        if "paths" in path_lower:
            title = f"{api_name}: Removed endpoint or field ({target})"
        elif "required" in path_lower:
            title = f"{api_name}: Removed required parameter ({target})"
        else:
            title = f"{api_name}: Removed schema property ({target})"
        summary = f"Removed from OpenAPI spec at {target}. Verify your integration does not depend on this."
    elif change_type in {"dictionary_item_added", "set_item_added"}:
        if "required" in path_lower:
            title = f"{api_name}: New required parameter ({target})"
            summary = f"A new required field was added at {target}, which may break existing requests."
        else:
            title = f"{api_name}: Added endpoint or field ({target})"
            summary = f"New addition detected in OpenAPI spec at {target}."
    elif change_type == "type_changes":
        title = f"{api_name}: Schema type changed ({target})"
        summary = f"Data type changed at {target}. Check serialization/deserialization logic."
    elif change_type == "values_changed" and "deprecated" in path_lower:
        title = f"{api_name}: Deprecation flag updated ({target})"
        summary = f"Deprecation status changed at {target}."
    else:
        title = f"{api_name}: OpenAPI spec updated ({target})"
        summary = f"Specification change ({change_type}) at {target}."
    return title[:500], summary


async def diff_api_spec(api: APICatalog, db: AsyncSession) -> List[Dict[str, Any]]:
    if not api.openapi_spec_url:
        return []

    current_spec = await fetch_spec(api.openapi_spec_url)
    if current_spec is None or not isinstance(current_spec, dict):
        raise RuntimeError(f"Could not retrieve a valid OpenAPI document for {api.slug}")

    # Query latest snapshot
    stmt = (
        select(OpenAPISnapshot)
        .where(OpenAPISnapshot.api_id == api.id)
        .order_by(OpenAPISnapshot.fetched_at.desc())
    )
    res = await db.execute(stmt)
    last_snapshot = res.scalars().first()

    spec_ver = None
    if isinstance(current_spec.get("info"), dict):
        spec_ver = str(current_spec["info"].get("version", ""))

    if not last_snapshot:
        # Save current spec as initial snapshot
        first_snapshot = OpenAPISnapshot(
            api_id=api.id,
            spec_json=current_spec,
            spec_version=spec_ver
        )
        db.add(first_snapshot)
        await db.commit()
        return []

    diff = DeepDiff(last_snapshot.spec_json, current_spec, ignore_order=True)
    if not diff:
        return []

    changes = []
    now_utc = datetime.now(timezone.utc)

    for change_type, change_data in diff.items():
        if isinstance(change_data, dict):
            paths_iter = change_data.keys()
        elif isinstance(change_data, (set, list)):
            paths_iter = change_data
        else:
            paths_iter = [str(change_data)]

        for path_key in paths_iter:
            path_str = str(path_key)
            severity = classify_diff(change_type, path_str)

            affected = [path_str] if "paths" in path_str.lower() else []
            readable_title, readable_summary = _humanize_diff(api.name, change_type, path_str, severity)
            change_dict = {
                "api_id": api.id,
                "source": "openapi_diff",
                "severity": severity,
                "title": readable_title,
                "what_changed": readable_summary,
                "affected_endpoints": affected,
                "deadline_date": None,
                "migration_summary": "Review the affected endpoint or schema property and update your client before upgrading.",
                "effort_estimate": "Medium" if severity == "CRITICAL" else "Low",
                "raw_content": str(diff)[:500],
                "published_at": now_utc,
            }
            changes.append(change_dict)

    # Save new snapshot
    new_snapshot = OpenAPISnapshot(
        api_id=api.id,
        spec_json=current_spec,
        spec_version=spec_ver
    )
    db.add(new_snapshot)
    await db.commit()

    return changes
