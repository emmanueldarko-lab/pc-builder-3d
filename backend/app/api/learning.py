"""Learning Centre endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..core.security import get_current_user
from ..database.connection import get_db
from ..models import Lesson, LessonCompletion, User

router = APIRouter(prefix="/api/lessons", tags=["learning"])


class LessonCompleteRequest(BaseModel):
    quizScore: int = Field(ge=0, le=100, default=0)


@router.get("")
def list_lessons(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    lessons = db.query(Lesson).order_by(Lesson.order_index).all()
    done = {c.lesson_id: c for c in db.query(LessonCompletion).filter(LessonCompletion.user_id == user.id).all()}
    items = []
    for l in lessons:
        c = done.get(l.id)
        items.append({
            "id": l.id, "orderIndex": l.order_index, "title": l.title, "summary": l.summary,
            "quizCount": len(l.quiz or []), "completed": c is not None,
            "quizScore": c.quiz_score if c else None,
            "completedAt": c.completed_at.isoformat() if c else None,
        })
    return {"items": items, "completed": len(done), "total": len(items)}


@router.get("/{lesson_id}")
def get_lesson(lesson_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    l = db.get(Lesson, lesson_id)
    if l is None:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    c = db.query(LessonCompletion).filter(LessonCompletion.user_id == user.id, LessonCompletion.lesson_id == l.id).first()
    return {"lesson": {"id": l.id, "orderIndex": l.order_index, "title": l.title, "summary": l.summary,
                       "content": l.content, "quiz": l.quiz, "completed": c is not None, "quizScore": c.quiz_score if c else None}}


@router.post("/{lesson_id}/complete")
def complete_lesson(lesson_id: str, body: LessonCompleteRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    l = db.get(Lesson, lesson_id)
    if l is None:
        raise HTTPException(status_code=404, detail="Lesson not found.")
    c = db.query(LessonCompletion).filter(LessonCompletion.user_id == user.id, LessonCompletion.lesson_id == l.id).first()
    if c is None:
        c = LessonCompletion(user_id=user.id, lesson_id=l.id, quiz_score=body.quizScore)
        db.add(c)
    else:
        c.quiz_score = max(c.quiz_score, body.quizScore)
    db.commit()
    return {"ok": True, "lessonId": l.id, "quizScore": body.quizScore}
