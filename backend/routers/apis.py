import uuid
from datetime import datetime
import re
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from database import get_db
from models.api_catalog import APICatalog
from models.change_event import ChangeEvent
from routers.changes import ChangeEventResponse
from tasks.scraper_tasks import _async_scrape_single_api

router = APIRouter(prefix="/apis", tags=["apis"])


class CustomAPICreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    category: str = Field(default="custom", max_length=100)
    changelog_url: Optional[str] = Field(default=None, max_length=1024)
    rss_feed_url: Optional[str] = Field(default=None, max_length=1024)
    github_repo: Optional[str] = Field(default=None, max_length=255)
    openapi_spec_url: Optional[str] = Field(default=None, max_length=1024)

class APICatalogResponse(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    category: Optional[str] = None
    changelog_url: Optional[str] = None
    logo_url: Optional[str] = None
    last_scraped_at: Optional[datetime] = None
    github_repo: Optional[str] = None
    openapi_spec_url: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class APIDetailResponse(APICatalogResponse):
    recent_changes: List[ChangeEventResponse] = []

@router.get("", response_model=List[APICatalogResponse])
async def get_all_apis(db: AsyncSession = Depends(get_db)):
    stmt = select(APICatalog).order_by(APICatalog.name)
    res = await db.execute(stmt)
    return res.scalars().all()


@router.post("", response_model=APICatalogResponse, status_code=status.HTTP_201_CREATED)
async def create_custom_api(req: CustomAPICreateRequest, db: AsyncSession = Depends(get_db)):
    base_slug = re.sub(r"[^a-z0-9]+", "-", req.name.strip().lower()).strip("-") or "custom-api"
    slug = base_slug
    idx = 2
    while True:
        existing = await db.execute(select(APICatalog).where(APICatalog.slug == slug))
        if not existing.scalar_one_or_none():
            break
        slug = f"{base_slug}-{idx}"
        idx += 1

    api = APICatalog(
        name=req.name.strip(),
        slug=slug,
        category=req.category.strip() or "custom",
        changelog_url=req.changelog_url.strip() if req.changelog_url else None,
        rss_feed_url=req.rss_feed_url.strip() if req.rss_feed_url else None,
        github_repo=req.github_repo.strip() if req.github_repo else None,
        openapi_spec_url=req.openapi_spec_url.strip() if req.openapi_spec_url else None,
    )
    db.add(api)
    await db.commit()
    await db.refresh(api)
    return api

@router.get("/search", response_model=List[APICatalogResponse])
async def search_apis(q: str = Query(""), db: AsyncSession = Depends(get_db)):
    if not q.strip():
        return await get_all_apis(db)
    stmt = select(APICatalog).where(APICatalog.name.ilike(f"%{q.strip()}%")).order_by(APICatalog.name)
    res = await db.execute(stmt)
    return res.scalars().all()

@router.get("/{slug}", response_model=APIDetailResponse)
async def get_api_by_slug(slug: str, db: AsyncSession = Depends(get_db)):
    stmt = select(APICatalog).where(APICatalog.slug == slug)
    res = await db.execute(stmt)
    api = res.scalar_one_or_none()
    if not api:
        raise HTTPException(status_code=404, detail="API not found in catalog")

    changes_stmt = (
        select(ChangeEvent)
        .where(ChangeEvent.api_id == api.id)
        .options(selectinload(ChangeEvent.api))
        .order_by(ChangeEvent.created_at.desc())
        .limit(5)
    )
    changes_res = await db.execute(changes_stmt)
    recent_changes = changes_res.scalars().all()

    detail = APIDetailResponse.model_validate(api)
    detail.recent_changes = [ChangeEventResponse.model_validate(c) for c in recent_changes]
    return detail


@router.post("/{slug}/refresh")
async def refresh_api_live_data(slug: str, db: AsyncSession = Depends(get_db)):
    stmt = select(APICatalog).where(APICatalog.slug == slug)
    res = await db.execute(stmt)
    api = res.scalar_one_or_none()
    if not api:
        raise HTTPException(status_code=404, detail="API not found in catalog")

    result = await _async_scrape_single_api(slug)
    return {"status": "ok", "slug": slug, "result": result}
