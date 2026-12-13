import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from database import get_db
from dependencies import get_optional_user
from models.user import User
from models.monitored_endpoint import MonitoredEndpoint
from services.endpoint_prober import (
    encode_api_key,
    decode_api_key,
    mask_api_key,
    probe_endpoint,
)
from services.mailer import send_immediate_endpoint_alert

router = APIRouter(prefix="/endpoints", tags=["endpoints"])


class EndpointProbePreviewRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=1024)
    method: str = "GET"
    auth_header_name: str = "Authorization"
    auth_prefix: str = "Bearer"
    api_key: Optional[str] = None


class EndpointCreateRequest(EndpointProbePreviewRequest):
    name: str = Field(..., min_length=1, max_length=255)


class EndpointResponse(BaseModel):
    id: uuid.UUID
    name: str
    url: str
    method: str
    auth_header_name: str
    auth_prefix: str
    api_key_masked: Optional[str] = None
    status: str
    last_status_code: Optional[int] = None
    last_latency_ms: Optional[int] = None
    last_error: Optional[str] = None
    deprecation_header: Optional[str] = None
    sunset_header: Optional[str] = None
    rate_limit_limit: Optional[int] = None
    rate_limit_remaining: Optional[int] = None
    rate_limit_reset: Optional[str] = None
    schema_fingerprint: Optional[Dict[str, Any]] = None
    last_diff_summary: Optional[str] = None
    last_checked_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


def _validate_http_url(url: str) -> str:
    cleaned = url.strip()
    if not (cleaned.startswith("https://") or cleaned.startswith("http://")):
        raise HTTPException(status_code=400, detail="URL must start with https:// or http://")
    return cleaned


@router.post("/probe-preview")
async def preview_endpoint_probe(req: EndpointProbePreviewRequest):
    url = _validate_http_url(req.url)
    result = await probe_endpoint(
        url=url,
        method=req.method,
        auth_header_name=req.auth_header_name,
        auth_prefix=req.auth_prefix,
        raw_api_key=req.api_key,
    )
    return {
        **result,
        "api_key_masked": mask_api_key(req.api_key),
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }


@router.get("", response_model=List[EndpointResponse])
async def list_monitored_endpoints(
    guest_id: Optional[str] = Query(None),
    x_guest_id: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    gid = x_guest_id or guest_id
    if current_user:
        stmt = select(MonitoredEndpoint).where(MonitoredEndpoint.user_id == current_user.id).order_by(MonitoredEndpoint.created_at.desc())
    elif gid:
        stmt = select(MonitoredEndpoint).where(MonitoredEndpoint.guest_session_id == gid).order_by(MonitoredEndpoint.created_at.desc())
    else:
        return []
    res = await db.execute(stmt)
    return res.scalars().all()


@router.post("", response_model=EndpointResponse, status_code=status.HTTP_201_CREATED)
async def create_monitored_endpoint(
    req: EndpointCreateRequest,
    background_tasks: BackgroundTasks,
    guest_id: Optional[str] = Query(None),
    x_guest_id: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    url = _validate_http_url(req.url)
    gid = x_guest_id or guest_id
    if not current_user and not gid:
        raise HTTPException(status_code=400, detail="Missing user session or guest_id")

    probe = await probe_endpoint(
        url=url,
        method=req.method,
        auth_header_name=req.auth_header_name,
        auth_prefix=req.auth_prefix,
        raw_api_key=req.api_key,
    )

    ep = MonitoredEndpoint(
        user_id=current_user.id if current_user else None,
        guest_session_id=None if current_user else gid,
        name=req.name.strip(),
        url=url,
        method=req.method.upper(),
        auth_header_name=req.auth_header_name.strip() or "Authorization",
        auth_prefix=req.auth_prefix.strip(),
        api_key_encrypted=encode_api_key(req.api_key),
        api_key_masked=mask_api_key(req.api_key),
        status=probe["status"],
        last_status_code=probe["status_code"],
        last_latency_ms=probe["latency_ms"],
        last_error=probe["error"],
        deprecation_header=probe["deprecation_header"],
        sunset_header=probe["sunset_header"],
        rate_limit_limit=probe["rate_limit_limit"],
        rate_limit_remaining=probe["rate_limit_remaining"],
        rate_limit_reset=probe["rate_limit_reset"],
        schema_fingerprint=probe["schema_fingerprint"],
        last_diff_summary=probe["diff_summary"],
        last_checked_at=datetime.now(timezone.utc),
    )
    db.add(ep)
    await db.commit()
    await db.refresh(ep)
    if current_user and ep.status in {"broken", "warning"}:
        background_tasks.add_task(
            send_immediate_endpoint_alert,
            current_user.email,
            ep.name,
            ep.url,
            ep.status,
            ep.last_diff_summary or ep.last_error or "Issue detected",
        )
    return ep


@router.post("/{endpoint_id}/probe", response_model=EndpointResponse)
async def reprobe_monitored_endpoint(
    endpoint_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    guest_id: Optional[str] = Query(None),
    x_guest_id: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    gid = x_guest_id or guest_id
    res = await db.execute(select(MonitoredEndpoint).where(MonitoredEndpoint.id == endpoint_id))
    ep = res.scalar_one_or_none()
    if not ep:
        raise HTTPException(status_code=404, detail="Monitored endpoint not found")
    if current_user and ep.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    if not current_user and (not gid or ep.guest_session_id != gid):
        raise HTTPException(status_code=403, detail="Not authorized")

    raw_key = decode_api_key(ep.api_key_encrypted)
    probe = await probe_endpoint(
        url=ep.url,
        method=ep.method,
        auth_header_name=ep.auth_header_name,
        auth_prefix=ep.auth_prefix,
        raw_api_key=raw_key,
        previous_schema=ep.schema_fingerprint,
        previous_status_code=ep.last_status_code,
    )

    ep.status = probe["status"]
    ep.last_status_code = probe["status_code"]
    ep.last_latency_ms = probe["latency_ms"]
    ep.last_error = probe["error"]
    ep.deprecation_header = probe["deprecation_header"]
    ep.sunset_header = probe["sunset_header"]
    ep.rate_limit_limit = probe["rate_limit_limit"]
    ep.rate_limit_remaining = probe["rate_limit_remaining"]
    ep.rate_limit_reset = probe["rate_limit_reset"]
    ep.schema_fingerprint = probe["schema_fingerprint"]
    ep.last_diff_summary = probe["diff_summary"]
    ep.last_checked_at = datetime.now(timezone.utc)

    db.add(ep)
    await db.commit()
    await db.refresh(ep)
    if current_user and ep.status in {"broken", "warning"}:
        background_tasks.add_task(
            send_immediate_endpoint_alert,
            current_user.email,
            ep.name,
            ep.url,
            ep.status,
            ep.last_diff_summary or ep.last_error or "Issue detected",
        )
    return ep


@router.delete("/{endpoint_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_monitored_endpoint(
    endpoint_id: uuid.UUID,
    guest_id: Optional[str] = Query(None),
    x_guest_id: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    gid = x_guest_id or guest_id
    res = await db.execute(select(MonitoredEndpoint).where(MonitoredEndpoint.id == endpoint_id))
    ep = res.scalar_one_or_none()
    if not ep:
        raise HTTPException(status_code=404, detail="Monitored endpoint not found")
    if current_user and ep.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    if not current_user and (not gid or ep.guest_session_id != gid):
        raise HTTPException(status_code=403, detail="Not authorized")

    await db.execute(delete(MonitoredEndpoint).where(MonitoredEndpoint.id == endpoint_id))
    await db.commit()
    return None
