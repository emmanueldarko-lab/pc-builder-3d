"""Challenge endpoints."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..core.security import get_current_user
from ..database.connection import get_db
from ..models import Build, Challenge, ChallengeCompletion, User
from ..schemas import ChallengeCompleteRequest
from ..services.challenge_engine import evaluate_challenge
from ..services.compatibility_engine import check_compatibility
from ..services.post_engine import run_post
from ..services.state import empty_state, normalize_state
from .builds import _enrich
from .deps import load_catalog

router = APIRouter(prefix="/api/challenges", tags=["challenges"])


def _serialize(ch: Challenge, completions: list[ChallengeCompletion] | None = None) -> dict:
    return {
        "id": ch.id, "title": ch.title, "description": ch.description, "difficulty": ch.difficulty, "mode": ch.mode,
        "timeLimitSeconds": ch.time_limit_seconds, "conditions": ch.conditions, "orderIndex": ch.order_index,
        "completions": [{"score": c.score, "timeSeconds": c.time_seconds, "completedAt": c.completed_at.isoformat()} for c in (completions or [])],
    }


@router.get("")
def list_challenges(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    rows = db.query(Challenge).order_by(Challenge.order_index).all()
    comps = db.query(ChallengeCompletion).filter(ChallengeCompletion.user_id == user.id).all()
    by_ch = {}
    for c in comps:
        by_ch.setdefault(c.challenge_id, []).append(c)
    return {"items": [_serialize(c, by_ch.get(c.id, [])) for c in rows]}


@router.get("/{challenge_id}")
def get_challenge(challenge_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    ch = db.get(Challenge, challenge_id)
    if ch is None:
        raise HTTPException(status_code=404, detail="Challenge not found.")
    comps = db.query(ChallengeCompletion).filter(ChallengeCompletion.user_id == user.id, ChallengeCompletion.challenge_id == ch.id).all()
    return {"challenge": _serialize(ch, comps)}


@router.post("/{challenge_id}/start", status_code=201)
def start_challenge(challenge_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    ch = db.get(Challenge, challenge_id)
    if ch is None:
        raise HTTPException(status_code=404, detail="Challenge not found.")
    catalog = load_catalog(db)
    initial = ch.initial_state or {}
    state = empty_state()
    state["installed"] = dict(initial.get("installed") or {})
    state["connections"] = list(initial.get("connections") or [])
    if initial.get("allowed_components"):
        state["allowed_components"] = initial["allowed_components"]
    state["challengeId"] = ch.id
    state["stats"]["startedAt"] = datetime.now(timezone.utc).isoformat()
    build = Build(user_id=user.id, name=ch.title, mode=ch.mode, status="in_progress", challenge_id=ch.id, state=state)
    db.add(build)
    db.commit()
    db.refresh(build)
    return _enrich(build, catalog)


@router.post("/{challenge_id}/complete")
def complete_challenge(challenge_id: str, body: ChallengeCompleteRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    ch = db.get(Challenge, challenge_id)
    if ch is None:
        raise HTTPException(status_code=404, detail="Challenge not found.")
    build = db.get(Build, body.buildId)
    if build is None or build.user_id != user.id:
        raise HTTPException(status_code=404, detail="Build not found.")
    catalog = load_catalog(db, include_inactive=True)
    state = normalize_state(build.state)
    stats = state["stats"]
    elapsed = int(stats.get("elapsedSeconds") or 0)
    if not elapsed and stats.get("startedAt"):
        try:
            started = datetime.fromisoformat(str(stats["startedAt"]).replace("Z", "+00:00"))
            elapsed = max(0, int((datetime.now(timezone.utc) - started).total_seconds()))
        except Exception:  # noqa: BLE001
            elapsed = 0
    compat = check_compatibility(state, catalog)
    post = run_post(state, catalog)
    result = evaluate_challenge(
        {"conditions": ch.conditions or {}, "time_limit_seconds": ch.time_limit_seconds}, state, catalog, post, compat, elapsed
    )
    if result["passed"]:
        comp = ChallengeCompletion(user_id=user.id, challenge_id=ch.id, score=float(result["score"]), time_seconds=elapsed)
        db.add(comp)
        db.commit()
    return {"challengeId": ch.id, "buildId": build.id, **result, "postResult": post["result"], "elapsedSeconds": elapsed}
