from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from redis.asyncio import Redis

from .config import settings
from .db import engine
from .errors import register_exception_handlers
from .routers import (admin, auth, bookings, catalog, experts, issues, lessons, mock, password,
    recording_uploads, recordings, students)
from .routers.signaling import signal

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.redis = Redis.from_url(str(settings.redis_url), decode_responses=True)
    yield
    await app.state.redis.aclose()
    await engine.dispose()

app = FastAPI(lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins,
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
register_exception_handlers(app)


@app.get("/healthz", tags=["health"])
async def healthz():
    return {"status": "ok"}
app.include_router(admin.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(password.router, prefix="/api/v1")
app.include_router(catalog.router, prefix="/api/v1")
app.include_router(students.router, prefix="/api/v1")
app.include_router(experts.router, prefix="/api/v1")
app.include_router(bookings.router, prefix="/api/v1")
app.include_router(issues.router, prefix="/api/v1")
app.include_router(mock.router, prefix="/api/v1")
app.include_router(recordings.router, prefix="/api/v1")
app.include_router(lessons.router, prefix="/api/v1")
app.include_router(recording_uploads.router, prefix="/api/v1")
app.include_router(signal.router)
