from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictInt,
    field_validator,
    model_validator,
)


def normalize_required_text(value: str, field_name: str) -> str:
    """Trim required string fields and reject blank values."""
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} cannot be blank")
    return cleaned


def ensure_utc_datetime(value: datetime) -> datetime:
    """Normalize datetimes to timezone-aware UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


PriceDecimal = Annotated[
    Decimal,
    Field(ge=0, max_digits=12, decimal_places=2),
]


class EventCreateRequest(BaseModel):
    """Request payload for creating an event."""

    model_config = ConfigDict(extra="forbid")

    event_code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=200)
    venue: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    event_date: datetime
    ticket_price: PriceDecimal
    total_seats: StrictInt | None = Field(default=None, ge=1)
    available_seats: StrictInt | None = Field(default=None, ge=0)

    @field_validator("event_code", "name", "venue")
    @classmethod
    def clean_text_fields(cls, value: str, info) -> str:
        return normalize_required_text(value, info.field_name)

    @field_validator("category")
    @classmethod
    def clean_category(cls, value: str) -> str:
        return normalize_required_text(value, "category").lower()

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("event_date")
    @classmethod
    def validate_future_date(cls, value: datetime) -> datetime:
        normalized = ensure_utc_datetime(value)
        if normalized <= datetime.now(UTC):
            raise ValueError("event_date must be in the future")
        return normalized

    @model_validator(mode="after")
    def resolve_seat_counts(self) -> "EventCreateRequest":
        if self.total_seats is None and self.available_seats is None:
            raise ValueError("total_seats or available_seats is required")
        if self.total_seats is None:
            if self.available_seats is None or self.available_seats < 1:
                raise ValueError("available_seats must be at least 1")
            self.total_seats = self.available_seats
        if self.available_seats is None:
            self.available_seats = self.total_seats
        if self.available_seats > self.total_seats:
            raise ValueError("available_seats cannot exceed total_seats")
        return self


class EventUpdateRequest(BaseModel):
    """Request payload for updating an existing event."""

    model_config = ConfigDict(extra="forbid")

    event_code: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=200)
    venue: str | None = Field(default=None, min_length=1, max_length=200)
    category: str | None = Field(default=None, min_length=1, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    event_date: datetime | None = None
    ticket_price: PriceDecimal | None = None
    total_seats: StrictInt | None = Field(default=None, ge=1)

    @field_validator("event_code", "name", "venue")
    @classmethod
    def clean_optional_text_fields(
        cls,
        value: str | None,
        info,
    ) -> str | None:
        if value is None:
            return None
        return normalize_required_text(value, info.field_name)

    @field_validator("category")
    @classmethod
    def clean_optional_category(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return normalize_required_text(value, "category").lower()

    @field_validator("description")
    @classmethod
    def clean_optional_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("event_date")
    @classmethod
    def validate_optional_future_date(
        cls,
        value: datetime | None,
    ) -> datetime | None:
        if value is None:
            return None
        normalized = ensure_utc_datetime(value)
        if normalized <= datetime.now(UTC):
            raise ValueError("event_date must be in the future")
        return normalized


class AddSeatsRequest(BaseModel):
    """Request payload for adding seats to an event."""

    model_config = ConfigDict(extra="forbid")

    seats: StrictInt = Field(ge=1)


class EventPublic(BaseModel):
    """Public event payload returned by event endpoints."""

    id: str
    event_code: str
    name: str
    venue: str
    category: str
    description: str | None = None
    event_date: datetime
    ticket_price: Decimal
    total_seats: int
    available_seats: int
    created_by: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class EventResponse(BaseModel):
    """Single-event response envelope."""

    event: EventPublic


class EventListResponse(BaseModel):
    """Event collection response envelope."""

    events: list[EventPublic]


class EventDeleteResponse(BaseModel):
    """Soft-delete confirmation response envelope."""

    message: str
    event: EventPublic
