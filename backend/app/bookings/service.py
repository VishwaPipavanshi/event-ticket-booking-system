from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from app.bookings.repository import (
    BookingAlreadyCancelledError,
    BookingNotFoundForCancelError,
    BookingRepository,
    EventNotFoundForBookingError,
    EventStartedError,
    IdempotencyConflictError,
    InsufficientSeatsError,
)
from app.bookings.schemas import (
    BookingPublic,
    EventSnapshotPublic,
)
from app.events.schemas import ensure_utc_datetime


class BookingEventNotFoundError(Exception):
    """Raised when booking an unknown or deleted event."""


class BookingNotFoundError(Exception):
    """Raised when a target booking does not exist."""


class BookingForbiddenError(Exception):
    """Raised when a customer attempts to cancel another user's booking."""


class BookingConflictError(Exception):
    """Raised on seat shortage, past event, double cancel, or key conflict."""


class InvalidIdempotencyKeyError(Exception):
    """Raised when a supplied Idempotency-Key header is blank."""


def _to_booking_public(record: dict[str, Any]) -> BookingPublic:
    snapshot = record["event_snapshot"]
    return BookingPublic(
        id=str(record["_id"]),
        user_id=record["user_id"],
        event_id=record["event_id"],
        event_snapshot=EventSnapshotPublic(
            event_code=snapshot["event_code"],
            name=snapshot["name"],
            venue=snapshot["venue"],
            event_date=ensure_utc_datetime(snapshot["event_date"]),
            ticket_price=Decimal(str(snapshot["ticket_price"])),
        ),
        tickets=record["tickets"],
        ticket_price=Decimal(str(record["ticket_price"])),
        total_price=Decimal(str(record["total_price"])),
        booking_date=ensure_utc_datetime(record["booking_date"]),
        status=record["status"],
        cancelled_at=(
            ensure_utc_datetime(record["cancelled_at"])
            if record.get("cancelled_at") is not None
            else None
        ),
    )


class BookingService:
    """Business logic for booking tickets, viewing history, and cancelling."""

    def __init__(self, repository: BookingRepository) -> None:
        self._repository = repository

    def book_tickets(
        self,
        event_id: str,
        *,
        customer_id: str,
        tickets: int,
        idempotency_key: str | None = None,
    ) -> tuple[BookingPublic, bool]:
        cleaned_key: str | None = None
        if idempotency_key is not None:
            cleaned_key = idempotency_key.strip()
            if not cleaned_key:
                raise InvalidIdempotencyKeyError(
                    "Idempotency-Key header cannot be blank",
                )

        now = datetime.now(UTC)
        try:
            record, created = self._repository.create_booking_atomic(
                user_id=customer_id,
                event_id=event_id,
                tickets=tickets,
                now=now,
                idempotency_key=cleaned_key,
            )
        except EventNotFoundForBookingError as exc:
            raise BookingEventNotFoundError("Event not found") from exc
        except EventStartedError as exc:
            raise BookingConflictError(
                "Past or already started events cannot be booked",
            ) from exc
        except InsufficientSeatsError as exc:
            raise BookingConflictError(
                "Not enough available seats for this booking",
            ) from exc
        except IdempotencyConflictError as exc:
            raise BookingConflictError(
                "Idempotency-Key has already been used with a different payload",
            ) from exc

        return _to_booking_public(record), created

    def list_my_bookings(self, customer_id: str) -> list[BookingPublic]:
        records = self._repository.list_by_user(customer_id)
        return [_to_booking_public(record) for record in records]

    def cancel_booking(
        self,
        booking_id: str,
        *,
        customer_id: str,
    ) -> BookingPublic:
        existing = self._repository.find_by_id(booking_id)
        if existing is None:
            raise BookingNotFoundError("Booking not found")
        if existing["user_id"] != customer_id:
            raise BookingForbiddenError(
                "You are not authorized to cancel this booking",
            )

        now = datetime.now(UTC)
        try:
            cancelled = self._repository.cancel_booking_atomic(
                booking_id=booking_id,
                user_id=customer_id,
                now=now,
            )
        except (
            BookingNotFoundForCancelError,
            EventNotFoundForBookingError,
        ) as exc:
            raise BookingNotFoundError("Booking not found") from exc
        except BookingAlreadyCancelledError as exc:
            raise BookingConflictError(
                "Booking has already been cancelled",
            ) from exc
        except EventStartedError as exc:
            raise BookingConflictError(
                "Cannot cancel booking after the event has started",
            ) from exc

        return _to_booking_public(cancelled)
