"""Compatibility checker and dashboard/statistics endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.security import get_current_user
from ..database.connection import get_db
from ..models import Build, ChallengeCompletion, Lesson, LessonCompletion, Report, User
from ..schemas import CompatibilityRequest
from ..services.cable_engine import cable_status
from ..services.compatibility_engine import check_compatibility
from ..services.diagnostic_engine import diagnose
from ..services.state import empty_state, normalize_state
from .deps import build_summary, load_catalog

router = APIRouter(prefix="/api", tags=["compatibility"])


@router.post("/compatibility/check")
def check(body: CompatibilityRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    catalog = load_catalog(db)
    state = normalize_state({"installed": body.installed, "connections": body.connections})
    compat = check_compatibility(state, catalog)
    diag = diagnose(state, catalog)
    return {"compatibility": compat, "power": diag["power"], "thermal": diag["thermal"],
            "cables": cable_status(state, catalog), "diagnostics": diag["diagnostics"], "counts": diag["counts"]}


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    builds = db.query(Build).filter(Build.user_id == user.id).order_by(Build.updated_at.desc()).all()
    reports = db.query(Report).filter(Report.user_id == user.id).order_by(Report.created_at.desc()).limit(5).all()
    lesson_total = db.query(func.count(Lesson.id)).scalar() or 0
    lessons_done = db.query(func.count(LessonCompletion.id)).filter(LessonCompletion.user_id == user.id).scalar() or 0
    completions = db.query(ChallengeCompletion).filter(ChallengeCompletion.user_id == user.id).all()
    completed_builds = [b for b in builds if b.status in ("completed", "booted", "post_passed")]
    scores = [float((r.data or {}).get("score") or 0) for r in reports]
    total_installs = sum(int((normalize_state(b.state).get("stats") or {}).get("installs", 0)) for b in builds)
    total_mistakes = sum(int((normalize_state(b.state).get("stats") or {}).get("mistakes", 0)) for b in builds)
    accuracy = round(total_installs / (total_installs + total_mistakes) * 100) if (total_installs + total_mistakes) else None
    return {
        "user": {"name": user.name, "email": user.email, "role": user.role},
        "recentBuilds": [build_summary(b) for b in builds[:5]],
        "stats": {
            "totalBuilds": len(builds),
            "completedSimulations": len(completed_builds),
            "averageScore": round(sum(scores) / len(scores)) if scores else None,
            "assemblyAccuracy": accuracy,
            "lessonsCompleted": lessons_done,
            "lessonsTotal": lesson_total,
            "challengesCompleted": len(completions),
        },
        "recentReports": [
            {"id": r.id, "buildId": r.build_id, "buildName": next((b.name for b in builds if b.id == r.build_id), "Build"),
             "score": (r.data or {}).get("score"), "postResult": ((r.data or {}).get("post") or {}).get("result"),
             "createdAt": r.created_at.isoformat() if r.created_at else None}
            for r in reports
        ],
    }
