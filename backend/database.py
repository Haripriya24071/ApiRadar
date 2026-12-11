from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from config import settings

database_url = settings.DATABASE_URL
if database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)

engine = create_async_engine(database_url, echo=False, future=True)

SessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

Base = declarative_base()

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        if database_url.startswith("sqlite"):
            res = await conn.exec_driver_sql("PRAGMA table_info(users)")
            cols = {row[1] for row in res.fetchall()}
            if "email_digest_enabled" not in cols:
                await conn.exec_driver_sql("ALTER TABLE users ADD COLUMN email_digest_enabled BOOLEAN NOT NULL DEFAULT 1")
            if "weekly_summary_enabled" not in cols:
                await conn.exec_driver_sql("ALTER TABLE users ADD COLUMN weekly_summary_enabled BOOLEAN NOT NULL DEFAULT 1")
