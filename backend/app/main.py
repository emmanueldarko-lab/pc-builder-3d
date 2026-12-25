"""FastAPI application entry point."""
from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .api import admin, auth, builds, challenges, compatibility, hardware, learning
from .core.config import settings
from .database.connection import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    init_db()
    yield


app = FastAPI(title="PC Builder 3D API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = exc.errors()
    first = errors[0] if errors else {}
    msg = first.get("msg", "Please check the submitted information.")
    if msg.startswith("Value error, "):
        msg = msg[len("Value error, "):]
    return JSONResponse(status_code=422, content={"detail": msg, "errors": [{"loc": e.get("loc"), "msg": e.get("msg")} for e in errors]})


@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception) -> JSONResponse:
    # Never expose stack traces or database details to clients.
    print(f"[error] {request.method} {request.url.path}: {type(exc).__name__}: {exc}")
    return JSONResponse(status_code=500, content={"detail": "An unexpected server error occurred. Please try again."})


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "pc-builder-3d", "environment": settings.environment}


app.include_router(auth.router)
app.include_router(hardware.router)
app.include_router(builds.router)
app.include_router(compatibility.router)
app.include_router(challenges.router)
app.include_router(learning.router)
app.include_router(admin.router)

settings.upload_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.upload_dir)), name="uploads")

if os.getenv("VERCEL"):
    # Serverless functions have a read-only filesystem except /tmp (point DATABASE_URL and
    # UPLOAD_DIR there). Make sure the schema and seed data exist on every cold start even
    # if the platform skips the ASGI lifespan hook.
    init_db()
