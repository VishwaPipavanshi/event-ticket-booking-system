from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt

BookingStatus = Literal["confirmed", "cancelled"]


class BookTicketsRequest(BaseModel):
    """Request payload for booking tickets for an event."""

    model_config = ConfigDict(extra="forbid")

    tickets: StrictInt = Field(ge=1)


class EventSnapshotPublic(BaseModel):
    """Snapshot of event details preserved at booking time."""

    event_code: str
    name: str
    venue: str
    event_date: datetime
    ticket_price: Decimal


class BookingPublic(BaseModel):
    """Public booking representation returned to the owning customer."""

    id: str
    user_id: str
    event_id: str
    event_snapshot: EventSnapshotPublic
    tickets: int
    ticket_price: Decimal
    total_price: Decimal
    booking_date: datetime
    status: BookingStatus
    cancelled_at: datetime | None = None


class BookingResponse(BaseModel):
    """Single-booking response envelope."""

    booking: BookingPublic


class BookingListResponse(BaseModel):
    """List of bookings response envelope."""

    bookings: list[BookingPublic]
