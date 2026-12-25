"""Shared API dependencies and serialisers."""
from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import Build, HardwareComponent, User
from ..services.state import normalize_state


def load_catalog(db: Session, include_inactive: bool = False) -> dict[str, dict]:
    query = db.query(HardwareComponent)
    if not include_inactive:
        query = query.filter(HardwareComponent.status == "active")
    out: dict[str, dict] = {}
    for c in query.all():
        out[c.id] = {
            "id": c.id, "category": c.category, "name": c.name, "manufacturer": c.manufacturer, "model": c.model,
            "price": c.price, "image": c.image, "model_file": c.model_file, "specs": c.specs or {},
            "compatibility_rules": c.compatibility_rules or {}, "installation_points": c.installation_points or [],
            "power_connectors": c.power_connectors or [], "status": c.status,
        }
    return out


def serialize_component(c: HardwareComponent) -> dict:
    return {
        "id": c.id, "category": c.category, "name": c.name, "manufacturer": c.manufacturer, "model": c.model,
        "price": c.price, "image": c.image, "model_file": c.model_file, "specs": c.specs or {},
        "compatibility_rules": c.compatibility_rules or {}, "installation_points": c.installation_points or [],
        "power_connectors": c.power_connectors or [], "status": c.status,
    }


def get_owned_build(build_id: str, db: Session, user: User) -> Build:
    build = db.get(Build, build_id)
    if build is None or (build.user_id != user.id and user.role != "admin"):
        raise HTTPException(status_code=404, detail="Build not found.")
    return build


def serialize_user(user: User) -> dict:
    return {"id": user.id, "email": user.email, "name": user.name, "role": user.role, "createdAt": user.created_at.isoformat() if user.created_at else None}


def build_summary(build: Build) -> dict:
    state = normalize_state(build.state)
    installed = state.get("installed") or {}
    return {
        "id": build.id, "name": build.name, "mode": build.mode, "status": build.status, "challengeId": build.challenge_id,
        "installedCount": len(installed), "connectionCount": len(state.get("connections") or []),
        "createdAt": build.created_at.isoformat() if build.created_at else None,
        "updatedAt": build.updated_at.isoformat() if build.updated_at else None,
    }
