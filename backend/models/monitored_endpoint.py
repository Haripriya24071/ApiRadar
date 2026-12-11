import uuid
from datetime import datetime
from typing import Optional, Dict, Any
from sqlalchemy import String, Integer, Text, DateTime, JSON, ForeignKey, func, Uuid
from sqlalchemy.orm import Mapped, mapped_column
from database import Base


class MonitoredEndpoint(Base):
    __tablename__ = "monitored_endpoints"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True)
    guest_session_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str] = mapped_column(String(1024), nullable=False)
    method: Mapped[str] = mapped_column(String(16), nullable=False, default="GET")
    auth_header_name: Mapped[str] = mapped_column(String(128), nullable=False, default="Authorization")
    auth_prefix: Mapped[str] = mapped_column(String(32), nullable=False, default="Bearer")
    api_key_encrypted: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    api_key_masked: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    # Latest probe telemetry
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending")  # healthy | warning | broken | pending
    last_status_code: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_latency_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    deprecation_header: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    sunset_header: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    rate_limit_limit: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    rate_limit_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    rate_limit_reset: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    schema_fingerprint: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    last_diff_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    last_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
