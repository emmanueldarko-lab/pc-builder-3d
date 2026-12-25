"""Authentication endpoints."""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.security import client_key, create_access_token, get_current_user, hash_password, rate_limiter, verify_password
from ..database.connection import get_db
from ..models import User
from ..schemas import ForgotPasswordRequest, LoginRequest, RegisterRequest, ResetPasswordRequest
from .deps import serialize_user

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_for(user: User) -> str:
    return create_access_token(user.id, {"role": user.role, "email": user.email})


@router.post("/register", status_code=201)
def register(body: RegisterRequest, request: Request, db: Session = Depends(get_db)) -> dict:
    rate_limiter.check(client_key(request, "register"), limit=10, window_seconds=600)
    if db.scalar(select(User).where(User.email == body.email)):
        raise HTTPException(status_code=409, detail="An account with this email address already exists.")
    user = User(email=body.email, name=body.name.strip(), password_hash=hash_password(body.password), role="user")
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"token": _token_for(user), "user": serialize_user(user)}


@router.post("/login")
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)) -> dict:
    rate_limiter.check(client_key(request, "login"), limit=20, window_seconds=300)
    email = body.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not user.is_active or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email address or password.")
    return {"token": _token_for(user), "user": serialize_user(user)}


@router.post("/logout")
def logout() -> dict:
    return {"ok": True, "message": "Signed out."}


@router.get("/me")
def me(user: User = Depends(get_current_user)) -> dict:
    return {"user": serialize_user(user)}


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)) -> dict:
    rate_limiter.check(client_key(request, "forgot"), limit=10, window_seconds=900)
    email = body.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    response: dict = {"ok": True, "message": "If an account exists for that email address, a password reset link has been issued."}
    if user is not None:
        token = secrets.token_urlsafe(32)
        user.reset_token_hash = hashlib.sha256(token.encode()).hexdigest()
        user.reset_token_expires = datetime.now(timezone.utc) + timedelta(minutes=30)
        db.commit()
        if settings.reset_token_echo:
            # Development convenience only: in production the token would be emailed and never returned.
            response["resetToken"] = token
    return response


@router.post("/reset-password")
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)) -> dict:
    token_hash = hashlib.sha256(body.token.encode()).hexdigest()
    user = db.scalar(select(User).where(User.reset_token_hash == token_hash))
    if user is None or user.reset_token_expires is None:
        raise HTTPException(status_code=400, detail="This password reset link is invalid or has expired.")
    expires = user.reset_token_expires
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="This password reset link is invalid or has expired.")
    user.password_hash = hash_password(body.password)
    user.reset_token_hash = None
    user.reset_token_expires = None
    db.commit()
    return {"ok": True, "message": "Password updated. You can now sign in with your new password."}
