"""Administration endpoints (role-protected)."""
from __future__ import annotations

import re
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.security import require_admin
from ..database.connection import get_db
from ..models import Build, Challenge, ChallengeCompletion, HardwareComponent, Lesson, LessonCompletion, Report, User
from ..schemas import ChallengeCreate, HardwareCreate, HardwareUpdate, LessonCreate, RoleUpdate
from .deps import serialize_component, serialize_user

router = APIRouter(prefix="/api/admin", tags=["admin"])

ALLOWED_MODEL_EXT = {".glb", ".gltf"}
ALLOWED_IMAGE_EXT = {".png", ".jpg", ".jpeg", ".webp", ".svg"}


@router.get("/stats")
def admin_stats(db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    by_category = db.query(HardwareComponent.category, func.count(HardwareComponent.id)).group_by(HardwareComponent.category).all()
    return {
        "users": db.query(func.count(User.id)).scalar() or 0,
        "builds": db.query(func.count(Build.id)).scalar() or 0,
        "reports": db.query(func.count(Report.id)).scalar() or 0,
        "hardware": db.query(func.count(HardwareComponent.id)).scalar() or 0,
        "hardwareByCategory": {c: n for c, n in by_category},
        "challenges": db.query(func.count(Challenge.id)).scalar() or 0,
        "challengeCompletions": db.query(func.count(ChallengeCompletion.id)).scalar() or 0,
        "lessons": db.query(func.count(Lesson.id)).scalar() or 0,
        "lessonCompletions": db.query(func.count(LessonCompletion.id)).scalar() or 0,
    }


@router.get("/users")
def admin_users(db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    users = db.query(User).order_by(User.created_at.desc()).all()
    return {"items": [serialize_user(u) for u in users]}


@router.put("/users/{user_id}/role")
def update_role(user_id: str, body: RoleUpdate, db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.id and body.role != "admin":
        raise HTTPException(status_code=400, detail="You cannot remove your own administrator role.")
    user.role = body.role
    db.commit()
    return {"user": serialize_user(user)}


@router.post("/hardware", status_code=201)
def create_hardware(body: HardwareCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    comp_id = body.id or f"{body.category}-{uuid.uuid4().hex[:8]}"
    if db.get(HardwareComponent, comp_id):
        raise HTTPException(status_code=409, detail="A component with this id already exists.")
    comp = HardwareComponent(
        id=comp_id, category=body.category, name=body.name, manufacturer=body.manufacturer, model=body.model,
        price=body.price, image=body.image, model_file=body.model_file, specs=body.specs,
        compatibility_rules=body.compatibility_rules, installation_points=body.installation_points,
        power_connectors=body.power_connectors, status=body.status,
    )
    db.add(comp)
    db.commit()
    db.refresh(comp)
    return {"component": serialize_component(comp)}


@router.put("/hardware/{component_id}")
def update_hardware(component_id: str, body: HardwareUpdate, db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    comp = db.get(HardwareComponent, component_id)
    if comp is None:
        raise HTTPException(status_code=404, detail="Hardware component not found.")
    for field in ("name", "manufacturer", "model", "price", "specs", "compatibility_rules", "installation_points", "power_connectors", "status"):
        value = getattr(body, field)
        if value is not None:
            setattr(comp, field, value)
    db.commit()
    db.refresh(comp)
    return {"component": serialize_component(comp)}


@router.delete("/hardware/{component_id}")
def delete_hardware(component_id: str, db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    comp = db.get(HardwareComponent, component_id)
    if comp is None:
        raise HTTPException(status_code=404, detail="Hardware component not found.")
    # Soft-delete keeps existing builds referencing the component readable.
    comp.status = "inactive"
    db.commit()
    return {"ok": True, "message": f"{comp.name} has been retired from the active library."}


@router.post("/hardware/{component_id}/model")
async def upload_model(component_id: str, kind: str = "model", file: UploadFile = File(...), db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    comp = db.get(HardwareComponent, component_id)
    if comp is None:
        raise HTTPException(status_code=404, detail="Hardware component not found.")
    ext = Path(file.filename or "").suffix.lower()
    allowed = ALLOWED_MODEL_EXT if kind == "model" else ALLOWED_IMAGE_EXT
    if ext not in allowed:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(allowed))}.")
    data = await file.read()
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"File exceeds the {settings.max_upload_mb}MB upload limit.")
    if not data:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if kind == "model":
        head = data[:4]
        if ext == ".glb" and not head.startswith(b"glTF"):
            raise HTTPException(status_code=400, detail="Invalid GLB file: missing glTF binary header.")
        if ext == ".gltf" and b'"asset"' not in data[:4096]:
            raise HTTPException(status_code=400, detail="Invalid glTF file: missing asset description.")
    safe_name = re.sub(r"[^a-zA-Z0-9_.-]", "_", f"{component_id}-{uuid.uuid4().hex[:8]}{ext}")
    folder = settings.upload_dir / ("models" if kind == "model" else "images")
    folder.mkdir(parents=True, exist_ok=True)
    (folder / safe_name).write_bytes(data)
    url = f"/uploads/{'models' if kind == 'model' else 'images'}/{safe_name}"
    if kind == "model":
        comp.model_file = url
    else:
        comp.image = url
    db.commit()
    return {"ok": True, "url": url, "component": serialize_component(comp)}


@router.post("/lessons", status_code=201)
def create_lesson(body: LessonCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    if db.get(Lesson, body.id):
        raise HTTPException(status_code=409, detail="A lesson with this id already exists.")
    if not body.content.get("sections"):
        raise HTTPException(status_code=400, detail="Lesson content must include at least one section.")
    lesson = Lesson(id=body.id, order_index=body.order_index, title=body.title, summary=body.summary, content=body.content, quiz=body.quiz)
    db.add(lesson)
    db.commit()
    return {"ok": True, "lessonId": lesson.id}


@router.post("/challenges", status_code=201)
def create_challenge(body: ChallengeCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    if db.get(Challenge, body.id):
        raise HTTPException(status_code=409, detail="A challenge with this id already exists.")
    ch = Challenge(id=body.id, title=body.title, description=body.description, difficulty=body.difficulty, mode=body.mode,
                   time_limit_seconds=body.time_limit_seconds, conditions=body.conditions, initial_state=body.initial_state, order_index=body.order_index)
    db.add(ch)
    db.commit()
    return {"ok": True, "challengeId": ch.id}
