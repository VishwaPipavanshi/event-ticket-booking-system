from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def normalize_email(email: str) -> str:
    """Normalize email addresses consistently for storage and lookups."""
    return email.strip().lower()


def clean_optional_full_name(value: str | None) -> str | None:
    """Strip optional full names and reject whitespace-only strings."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Full name cannot be blank")
    return cleaned


def validate_password_strength(value: str) -> str:
    """Require uppercase, lowercase, and numeric characters in passwords."""
    has_upper = any(char.isupper() for char in value)
    has_lower = any(char.islower() for char in value)
    has_digit = any(char.isdigit() for char in value)
    if not (has_upper and has_lower and has_digit):
        raise ValueError(
            "Password must contain uppercase, lowercase, and numeric characters",
        )
    return value


class CustomerRegisterRequest(BaseModel):
    """Request payload for customer registration."""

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


class CustomerLoginRequest(BaseModel):
    """Request payload for customer login."""

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class CustomerPublic(BaseModel):
    """Safe customer representation without sensitive fields."""

    id: str
    email: str
    role: Literal["customer"] = "customer"
    status: str
    full_name: str | None = None


class CustomerRegisterResponse(BaseModel):
    """Response payload returned after customer registration."""

    customer: CustomerPublic


class TokenResponse(BaseModel):
    """JWT access token response payload."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
