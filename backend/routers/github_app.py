import hashlib
import hmac
import json

from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, Request

from config import settings
from services.github_app import scan_installation

router = APIRouter(prefix="/github", tags=["github-app"])


@router.post("/webhook", status_code=202)
async def webhook(
    request: Request,
    background: BackgroundTasks,
    x_github_event: str = Header(""),
    x_hub_signature_256: str = Header(""),
):
    body = await request.body()
    secret = settings.GITHUB_WEBHOOK_SECRET
    expected = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    if not secret or not hmac.compare_digest(expected.encode(), x_hub_signature_256.encode()):
        raise HTTPException(status_code=401, detail="Bad signature")

    data = json.loads(body)
    repos = []
    if x_github_event == "push" and data["ref"] == f"refs/heads/{data['repository']['default_branch']}":
        repos = [data["repository"]["full_name"]]
    elif x_github_event == "installation" and data["action"] == "created":
        repos = [r["full_name"] for r in data.get("repositories", [])]
    elif x_github_event == "installation_repositories":
        repos = [r["full_name"] for r in data.get("repositories_added", [])]
    if repos:
        background.add_task(scan_installation, data["installation"]["id"], repos)
    return {"queued": len(repos)}
