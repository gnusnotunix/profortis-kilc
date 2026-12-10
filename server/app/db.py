from sqlalchemy import MetaData
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from .config import settings

DB_URL = make_url(str(settings.postgres_url)).set(drivername="postgresql+asyncpg")

engine = create_async_engine(
    DB_URL,
    pool_size=10,
    max_overflow=10,
    pool_pre_ping=True,
    connect_args={"server_settings": {"timezone": "UTC"}},
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

class Base(DeclarativeBase):
    pass
