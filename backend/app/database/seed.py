"""Idempotent database seeding: hardware catalog, challenges, lessons and bootstrap admin."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.security import hash_password
from ..models import Challenge, HardwareComponent, Lesson, User
from ..services.catalog import CHALLENGES, HARDWARE, LESSONS


def seed_database(db: Session) -> None:
    # Hardware: insert catalog entries that are missing, but never overwrite existing rows
    # so administrator edits survive restarts and new catalog releases reach existing databases.
    existing_hardware = {h.id for h in db.query(HardwareComponent.id).all()}
    for item in HARDWARE:
        if item["id"] in existing_hardware:
            continue
        db.add(HardwareComponent(
            id=item["id"], category=item["category"], name=item["name"], manufacturer=item["manufacturer"],
            model=item["model"], price=item.get("price"), image=item.get("image"), model_file=item.get("model_file"),
            specs=item.get("specs") or {}, compatibility_rules=item.get("compatibility_rules") or {},
            installation_points=item.get("installation_points") or [], power_connectors=item.get("power_connectors") or [],
            status="active",
        ))

    existing_challenges = {c.id for c in db.query(Challenge).all()}
    for ch in CHALLENGES:
        if ch["id"] in existing_challenges:
            continue
        db.add(Challenge(
            id=ch["id"], title=ch["title"], description=ch["description"], difficulty=ch["difficulty"], mode=ch["mode"],
            time_limit_seconds=ch.get("time_limit_seconds"), conditions=ch.get("conditions") or {},
            initial_state=ch.get("initial_state") or {}, order_index=ch.get("order_index", 0),
        ))

    existing_lessons = {l.id for l in db.query(Lesson).all()}
    for lesson in LESSONS:
        if lesson["id"] in existing_lessons:
            continue
        db.add(Lesson(id=lesson["id"], order_index=lesson["order_index"], title=lesson["title"], summary=lesson["summary"],
                      content=lesson["content"], quiz=lesson["quiz"]))

    admin = db.scalar(select(User).where(User.email == settings.admin_email.lower()))
    if admin is None:
        db.add(User(email=settings.admin_email.lower(), name="Administrator", password_hash=hash_password(settings.admin_password), role="admin"))
    db.commit()
