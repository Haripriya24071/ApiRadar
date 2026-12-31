"""Open a GitHub issue when an announced API change matches code in an installed repo."""
import logging
import time
from datetime import datetime

import httpx
from jose import jwt
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from config import settings
from database import SessionLocal
from models.change_event import ChangeEvent
from services.repo_scanner import download_repo, find_terms

logger = logging.getLogger("apiradar")
API = "https://api.github.com"


def _client(token: str) -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url=API, timeout=30, headers={
        "Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"})


def _app_jwt() -> str:
    now = int(time.time())
    key = settings.GITHUB_APP_PRIVATE_KEY.replace("\\n", "\n")
    return jwt.encode({"iat": now - 60, "exp": now + 540, "iss": settings.GITHUB_APP_ID}, key, algorithm="RS256")


async def _installation_token(installation_id: int) -> str:
    async with _client(_app_jwt()) as c:
        r = await c.post(f"/app/installations/{installation_id}/access_tokens")
        r.raise_for_status()
        return r.json()["token"]


async def upcoming_changes() -> list[ChangeEvent]:
    """Only sourced changes with a future date; this also keeps demo seed rows out."""
    async with SessionLocal() as db:
        rows = (await db.execute(select(ChangeEvent).options(selectinload(ChangeEvent.api)).where(
            ChangeEvent.deadline_date > datetime.utcnow().date()))).scalars().all()
    return [c for c in rows if (c.raw_content or "").startswith("https://") and c.affected_endpoints]


def issue_for(change, matches) -> dict:
    lines = "\n".join(f"- `{path}` line {line} uses `{term}`" for term, path, line in matches[:20])
    return {
        "title": f"{change.api.name}: {change.title} (by {change.deadline_date})"[:250],
        "labels": ["apiradar"],
        "body": f"{lines}\n\n{change.migration_summary or ''}\n\nSource: {change.raw_content.splitlines()[0]}\n\n<!-- apiradar:{change.id} -->",
    }


async def scan_repo(token: str, repo: str, changes) -> None:
    hits = find_terms(await download_repo(f"https://github.com/{repo}", token),
                      {t for c in changes for t in c.affected_endpoints})
    found = [(c, [(t, p, n) for t in c.affected_endpoints for p, n in hits.get(t, [])]) for c in changes]
    found = [(c, m) for c, m in found if m]
    if not found:
        return
    async with _client(token) as c:
        # shortcut: checks the newest 100 apiradar issues only; store sent alerts in the DB past that
        r = await c.get(f"/repos/{repo}/issues", params={"labels": "apiradar", "state": "all", "per_page": 100})
        r.raise_for_status()
        seen = " ".join(i.get("body") or "" for i in r.json())
        for change, matches in found:
            if f"apiradar:{change.id}" not in seen:
                (await c.post(f"/repos/{repo}/issues", json=issue_for(change, matches))).raise_for_status()


async def scan_installation(installation_id: int, repos: list[str] | None = None) -> None:
    changes = await upcoming_changes()
    if not changes:
        return
    token = await _installation_token(installation_id)
    if repos is None:
        async with _client(token) as c:
            r = await c.get("/installation/repositories", params={"per_page": 100})
            r.raise_for_status()
            repos = [x["full_name"] for x in r.json()["repositories"]]
    for repo in repos:
        try:
            await scan_repo(token, repo, changes)
        except Exception:
            logger.exception("Scan failed for %s", repo)


async def scan_all_installations() -> dict:
    if not (settings.GITHUB_APP_ID and settings.GITHUB_APP_PRIVATE_KEY):
        return {"status": "skipped"}
    async with _client(_app_jwt()) as c:
        r = await c.get("/app/installations", params={"per_page": 100})
        r.raise_for_status()
        ids = [i["id"] for i in r.json()]
    for installation_id in ids:
        try:
            await scan_installation(installation_id)
        except Exception:
            logger.exception("Scan failed for installation %s", installation_id)
    return {"status": "ok", "installations": len(ids)}
