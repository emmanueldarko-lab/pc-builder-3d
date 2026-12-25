"""Pydantic request schemas."""
from __future__ import annotations

import re
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$")


def validate_password(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise ValueError("Password must contain at least one letter and one number.")
    return password


class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("Enter a valid email address.")
        return v

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        return validate_password(v)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        return validate_password(v)


class BuildCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    mode: Literal["practice", "advanced"] = "practice"
    challenge_id: str | None = None


class BuildUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    state: dict[str, Any] | None = None
    mode: Literal["practice", "advanced"] | None = None
    status: str | None = None


class InstallRequest(BaseModel):
    componentId: str = Field(min_length=1, max_length=64)
    slot: str = Field(min_length=1, max_length=40)
    rotation: int = 0


class RemoveRequest(BaseModel):
    componentId: str = Field(min_length=1, max_length=64)


class PositionRequest(BaseModel):
    componentId: str = Field(min_length=1, max_length=64)
    position: list[float] = Field(min_length=3, max_length=3)


class RotateRequest(BaseModel):
    componentId: str = Field(min_length=1, max_length=64)
    rotation: int


class ConnectionCreate(BaseModel):
    type: str = Field(min_length=1, max_length=40)
    from_component: str | None = Field(default=None, alias="from", max_length=64)
    to_component: str | None = Field(default=None, alias="to", max_length=64)
    fromPort: str | None = None
    toPort: str | None = None

    model_config = {"populate_by_name": True}


class CompatibilityRequest(BaseModel):
    installed: dict[str, Any] = Field(default_factory=dict)
    connections: list[dict[str, Any]] = Field(default_factory=list)


class PostRequest(BaseModel):
    powerSwitch: bool | None = None
    useCaseButton: bool = True


class ChallengeCompleteRequest(BaseModel):
    buildId: str


class HardwareCreate(BaseModel):
    id: str | None = Field(default=None, max_length=64)
    category: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=2, max_length=160)
    manufacturer: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=120)
    price: float | None = None
    image: str | None = None
    model_file: str | None = None
    specs: dict[str, Any] = Field(default_factory=dict)
    compatibility_rules: dict[str, Any] = Field(default_factory=dict)
    installation_points: list[Any] = Field(default_factory=list)
    power_connectors: list[Any] = Field(default_factory=list)
    status: str = "active"


class HardwareUpdate(BaseModel):
    name: str | None = None
    manufacturer: str | None = None
    model: str | None = None
    price: float | None = None
    specs: dict[str, Any] | None = None
    compatibility_rules: dict[str, Any] | None = None
    installation_points: list[Any] | None = None
    power_connectors: list[Any] | None = None
    status: str | None = None


class RoleUpdate(BaseModel):
    role: Literal["user", "admin"]


class LessonCreate(BaseModel):
    id: str = Field(min_length=3, max_length=64)
    title: str
    summary: str
    order_index: int = 0
    content: dict[str, Any] = Field(default_factory=dict)
    quiz: list[dict[str, Any]] = Field(default_factory=list)


class ChallengeCreate(BaseModel):
    id: str = Field(min_length=3, max_length=64)
    title: str
    description: str
    difficulty: str = "Beginner"
    mode: Literal["practice", "advanced"] = "advanced"
    time_limit_seconds: int | None = None
    conditions: dict[str, Any] = Field(default_factory=dict)
    initial_state: dict[str, Any] = Field(default_factory=dict)
    order_index: int = 0
