from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.authentication.schemas import (
    clean_optional_full_name,
    validate_password_strength,
)

AdminRole = Literal["super_admin", "event_admin"]
ApprovalStatus = Literal["pending", "approved", "rejected"]
AccountStatus = Literal["active", "suspended", "disabled"]


class AdminRegisterRequest(BaseModel):
    """Request payload for submitting an administrator registration."""

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, min_length=1, max_length=100)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str | None) -> str | None:
        return clean_optional_full_name(value)

    @field_validator("password")
    @classmethod
    def validate_password_complexity(cls, value: str) -> str:
        return validate_password_strength(value)


class AdminLoginRequest(BaseModel):
    """Request payload for administrator login."""

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class AdminPublic(BaseModel):
    """Safe administrator representation without sensitive fields."""

    id: str
    email: str
    full_name: str | None = None
    role: AdminRole
    approval_status: ApprovalStatus
    account_status: AccountStatus
    approved_by: str | None = None
    approved_at: datetime | None = None


class AdminRegisterResponse(BaseModel):
    """Response payload returned after administrator registration."""

    admin: AdminPublic


class AdminApprovalListResponse(BaseModel):
    """Response payload listing administrator applications."""

    admins: list[AdminPublic]


class AdminApprovalUpdateRequest(BaseModel):
    """Request payload for approving or rejecting an admin application."""

    model_config = ConfigDict(extra="forbid")

    approval_status: Literal["approved", "rejected"]


class AdminApprovalUpdateResponse(BaseModel):
    """Response payload returned after updating an admin application."""

    admin: AdminPublic
