import asyncio
import ipaddress
import base64
import hashlib
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any, Dict, List, Optional, Tuple
import httpx

from config import settings


async def _block_private(request: httpx.Request) -> None:
    """Runs on every request, redirects included, so users cannot reach internal services."""
    # shortcut: DNS can change between this check and the connection; add egress firewall rules
    host = request.url.host
    infos = await asyncio.get_running_loop().getaddrinfo(host, None)
    if not all(ipaddress.ip_address(i[4][0].split("%")[0]).is_global for i in infos):
        raise ValueError("Private or internal addresses are not allowed")


def _xor_key() -> bytes:
    return hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()


def encode_api_key(raw_key: Optional[str]) -> Optional[str]:
    if not raw_key or not raw_key.strip():
        return None
    data = raw_key.strip().encode("utf-8")
    key = _xor_key()
    xored = bytes(b ^ key[i % len(key)] for i, b in enumerate(data))
    return base64.urlsafe_b64encode(xored).decode("ascii")


def decode_api_key(encoded: Optional[str]) -> Optional[str]:
    if not encoded:
        return None
    try:
        data = base64.urlsafe_b64decode(encoded.encode("ascii"))
        key = _xor_key()
        raw = bytes(b ^ key[i % len(key)] for i, b in enumerate(data))
        return raw.decode("utf-8")
    except Exception:
        return None


def mask_api_key(raw_key: Optional[str]) -> Optional[str]:
    if not raw_key or not raw_key.strip():
        return None
    s = raw_key.strip()
    if len(s) <= 8:
        return "•" * len(s)
    return f"{s[:4]}••••{s[-4:]}"


def extract_json_schema(payload: Any, prefix: str = "", depth: int = 0) -> Dict[str, str]:
    """Extract a structural field->type map without storing any sensitive values."""
    schema: Dict[str, str] = {}
    if depth > 3:
        return schema
    if isinstance(payload, dict):
        for k, v in list(payload.items())[:50]:
            path = f"{prefix}.{k}" if prefix else str(k)
            if isinstance(v, dict):
                schema[path] = "object"
                schema.update(extract_json_schema(v, path, depth + 1))
            elif isinstance(v, list):
                schema[path] = "array"
                if v and isinstance(v[0], dict):
                    schema.update(extract_json_schema(v[0], f"{path}[]", depth + 1))
            elif v is None:
                schema[path] = "null"
            elif isinstance(v, bool):
                schema[path] = "boolean"
            elif isinstance(v, (int, float)):
                schema[path] = "number"
            else:
                schema[path] = "string"
    elif isinstance(payload, list) and payload:
        schema["[]"] = "array"
        if isinstance(payload[0], dict):
            schema.update(extract_json_schema(payload[0], "[]", depth + 1))
    return schema


def diff_schemas(prev: Optional[Dict[str, str]], curr: Optional[Dict[str, str]]) -> Tuple[List[str], List[str]]:
    """Return (breaking_changes, non_breaking_changes) between two schema maps."""
    if not prev or not curr:
        return [], []
    breaking: List[str] = []
    non_breaking: List[str] = []
    for field, old_type in prev.items():
        if field not in curr:
            breaking.append(f"Removed field '{field}' (was {old_type})")
        elif curr[field] != old_type and old_type != "null" and curr[field] != "null":
            breaking.append(f"Type changed for '{field}': {old_type} -> {curr[field]}")
    for field, new_type in curr.items():
        if field not in prev:
            non_breaking.append(f"Added field '{field}' ({new_type})")
    return breaking, non_breaking


def _parse_int_header(headers: httpx.Headers, names: List[str]) -> Optional[int]:
    for name in names:
        val = headers.get(name)
        if val is not None:
            try:
                return int(float(val.strip()))
            except ValueError:
                continue
    return None


def parse_sunset_days(sunset_val: Optional[str]) -> Optional[int]:
    if not sunset_val:
        return None
    try:
        dt = parsedate_to_datetime(sunset_val.strip())
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return (dt - datetime.now(timezone.utc)).days
    except Exception:
        return None


async def probe_endpoint(
    url: str,
    method: str = "GET",
    auth_header_name: str = "Authorization",
    auth_prefix: str = "Bearer",
    raw_api_key: Optional[str] = None,
    previous_schema: Optional[Dict[str, str]] = None,
    previous_status_code: Optional[int] = None,
) -> Dict[str, Any]:
    headers: Dict[str, str] = {"Accept": "application/json", "User-Agent": "ApiRadar-Probe/1.0"}
    if raw_api_key and raw_api_key.strip():
        key_val = raw_api_key.strip()
        header_val = f"{auth_prefix.strip()} {key_val}".strip() if auth_prefix.strip() else key_val
        headers[auth_header_name.strip() or "Authorization"] = header_val

    started = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=12.0, follow_redirects=True, event_hooks={"request": [_block_private]}) as client:
            resp = await client.request(method.upper(), url, headers=headers)
        latency_ms = int((time.perf_counter() - started) * 1000)
    except Exception as exc:
        return {
            "status": "broken",
            "status_code": None,
            "latency_ms": int((time.perf_counter() - started) * 1000),
            "error": str(exc)[:400],
            "deprecation_header": None,
            "sunset_header": None,
            "sunset_days": None,
            "rate_limit_limit": None,
            "rate_limit_remaining": None,
            "rate_limit_reset": None,
            "schema_fingerprint": previous_schema,
            "diff_summary": f"Connection failed: {str(exc)[:200]}",
            "breaking_changes": [f"Endpoint unreachable: {str(exc)[:180]}"],
            "non_breaking_changes": [],
        }

    deprecation_header = resp.headers.get("deprecation") or resp.headers.get("x-deprecation")
    sunset_header = resp.headers.get("sunset")
    warning_header = resp.headers.get("warning")
    if not deprecation_header and warning_header and "299" in warning_header:
        deprecation_header = warning_header[:200]
    sunset_days = parse_sunset_days(sunset_header)

    rl_limit = _parse_int_header(resp.headers, ["x-ratelimit-limit", "ratelimit-limit", "x-rate-limit-limit"])
    rl_remaining = _parse_int_header(resp.headers, ["x-ratelimit-remaining", "ratelimit-remaining", "x-rate-limit-remaining"])
    rl_reset = resp.headers.get("x-ratelimit-reset") or resp.headers.get("ratelimit-reset") or resp.headers.get("retry-after")

    curr_schema: Optional[Dict[str, str]] = None
    try:
        data = resp.json()
        curr_schema = extract_json_schema(data)
    except Exception:
        curr_schema = None

    breaking, non_breaking = diff_schemas(previous_schema, curr_schema)

    status = "healthy"
    notes: List[str] = []

    if resp.status_code in {401, 403}:
        status = "broken"
        notes.append(f"Auth rejected ({resp.status_code}) — check your API key or permissions")
    elif resp.status_code == 429:
        status = "warning"
        notes.append("Rate limit exceeded (429 Too Many Requests)")
    elif resp.status_code >= 400:
        status = "broken"
        notes.append(f"Endpoint returned HTTP {resp.status_code}")

    if previous_status_code and previous_status_code < 400 and resp.status_code >= 400:
        breaking.insert(0, f"Status degraded from {previous_status_code} to {resp.status_code}")

    if breaking:
        status = "broken"
        notes.extend(breaking[:3])

    if sunset_header or deprecation_header:
        if status == "healthy":
            status = "warning"
        if sunset_days is not None and sunset_days <= 90:
            notes.append(f"Sunset header detected: retiring in {sunset_days} days ({sunset_header})")
        elif sunset_header:
            notes.append(f"Sunset header detected: {sunset_header}")
        if deprecation_header:
            notes.append(f"Deprecation header detected: {deprecation_header}")

    if rl_limit and rl_remaining is not None and rl_limit > 0:
        pct_used = round(((rl_limit - rl_remaining) / rl_limit) * 100)
        if pct_used >= 85 and status == "healthy":
            status = "warning"
            notes.append(f"Rate limit at {pct_used}% capacity ({rl_remaining}/{rl_limit} remaining)")

    if not notes and non_breaking:
        notes.append(f"{len(non_breaking)} non-breaking field(s) added")

    return {
        "status": status,
        "status_code": resp.status_code,
        "latency_ms": latency_ms,
        "error": None if resp.status_code < 400 else f"HTTP {resp.status_code}",
        "deprecation_header": deprecation_header,
        "sunset_header": sunset_header,
        "sunset_days": sunset_days,
        "rate_limit_limit": rl_limit,
        "rate_limit_remaining": rl_remaining,
        "rate_limit_reset": rl_reset,
        "schema_fingerprint": curr_schema or previous_schema,
        "diff_summary": "; ".join(notes) if notes else "Endpoint healthy — schema and headers unchanged",
        "breaking_changes": breaking,
        "non_breaking_changes": non_breaking,
    }
