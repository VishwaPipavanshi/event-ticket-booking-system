from datetime import datetime
from decimal import Decimal
from typing import Any, Protocol

from bson import Decimal128, ObjectId
from pymongo import ReturnDocument
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from app.events.schemas import ensure_utc_datetime


class EventNotFoundForBookingError(Exception):
    """Raised when the target event does not exist or is soft-deleted."""


class BookingNotFoundForCancelError(Exception):
    """Raised when the target booking record does not exist."""


class EventStartedError(Exception):
    """Raised when booking or cancelling after the event has started."""


class InsufficientSeatsError(Exception):
    """Raised when available seats are fewer than requested tickets."""


class IdempotencyConflictError(Exception):
    """Raised when an Idempotency-Key is reused with a different payload."""


class BookingAlreadyCancelledError(Exception):
    """Raised when cancelling an already cancelled booking."""


class BookingRepository(Protocol):
    """Persistence contract for transactional ticket bookings."""

    def ensure_indexes(self) -> None:
        ...

    def create_booking_atomic(
        self,
        *,
        user_id: str,
        event_id: str,
        tickets: int,
        now: datetime,
        idempotency_key: str | None = None,
    ) -> tuple[dict[str, Any], bool]:
        ...

    def list_by_user(self, user_id: str) -> list[dict[str, Any]]:
        ...

    def find_by_id(self, booking_id: str) -> dict[str, Any] | None:
        ...

    def cancel_booking_atomic(
        self,
        *,
        booking_id: str,
        user_id: str,
        now: datetime,
    ) -> dict[str, Any]:
        ...


def _to_decimal(value: Any) -> Decimal:
    if isinstance(value, Decimal128):
        return value.to_decimal()
    return Decimal(str(value))


def _from_booking_doc(document: dict[str, Any] | None) -> dict[str, Any] | None:
    if document is None:
        return None
    converted = dict(document)
    for money_field in ("ticket_price", "total_price"):
        if money_field in converted:
            converted[money_field] = _to_decimal(converted[money_field])
    for date_field in ("booking_date", "created_at", "updated_at", "cancelled_at"):
        value = converted.get(date_field)
        if isinstance(value, datetime):
            converted[date_field] = ensure_utc_datetime(value)

    snapshot = converted.get("event_snapshot")
    if isinstance(snapshot, dict):
        snap_copy = dict(snapshot)
        if "ticket_price" in snap_copy:
            snap_copy["ticket_price"] = _to_decimal(snap_copy["ticket_price"])
        if isinstance(snap_copy.get("event_date"), datetime):
            snap_copy["event_date"] = ensure_utc_datetime(
                snap_copy["event_date"],
            )
        converted["event_snapshot"] = snap_copy
    return converted


class MongoBookingRepository:
    """MongoDB transactional repository for the bookings and events collections."""

    def __init__(self, database: Database) -> None:
        self._client = database.client
        self._events = database["events"]
        self._bookings = database["bookings"]

    def ensure_indexes(self) -> None:
        self._bookings.create_index([("user_id", 1), ("booking_date", -1)])
        self._bookings.create_index(
            [("user_id", 1), ("idempotency_key", 1)],
            unique=True,
            partialFilterExpression={"idempotency_key": {"$type": "string"}},
        )

    def create_booking_atomic(
        self,
        *,
        user_id: str,
        event_id: str,
        tickets: int,
        now: datetime,
        idempotency_key: str | None = None,
    ) -> tuple[dict[str, Any], bool]:
        if not ObjectId.is_valid(event_id):
            raise EventNotFoundForBookingError

        try:
            with (
                self._client.start_session() as session,
                session.start_transaction(),
            ):
                    if idempotency_key is not None:
                        existing = self._bookings.find_one(
                            {
                                "user_id": user_id,
                                "idempotency_key": idempotency_key,
                            },
                            session=session,
                        )
                        if existing is not None:
                            if (
                                existing["event_id"] != event_id
                                or existing["tickets"] != tickets
                            ):
                                raise IdempotencyConflictError
                            parsed = _from_booking_doc(existing)
                            assert parsed is not None
                            return parsed, False

                    updated_event = self._events.find_one_and_update(
                        {
                            "_id": ObjectId(event_id),
                            "is_deleted": {"$ne": True},
                            "event_date": {"$gt": now},
                            "available_seats": {"$gte": tickets},
                        },
                        {
                            "$inc": {"available_seats": -tickets},
                            "$set": {"updated_at": now},
                        },
                        return_document=ReturnDocument.AFTER,
                        session=session,
                    )
                    if updated_event is None:
                        event_doc = self._events.find_one(
                            {"_id": ObjectId(event_id)},
                            session=session,
                        )
                        if event_doc is None or event_doc.get("is_deleted"):
                            raise EventNotFoundForBookingError
                        if ensure_utc_datetime(event_doc["event_date"]) <= now:
                            raise EventStartedError
                        raise InsufficientSeatsError

                    ticket_price = _to_decimal(updated_event["ticket_price"])
                    total_price = (ticket_price * Decimal(tickets)).quantize(
                        Decimal("0.01"),
                    )
                    mongo_doc: dict[str, Any] = {
                        "user_id": user_id,
                        "event_id": event_id,
                        "event_snapshot": {
                            "event_code": updated_event["event_code"],
                            "name": updated_event["name"],
                            "venue": updated_event["venue"],
                            "event_date": updated_event["event_date"],
                            "ticket_price": Decimal128(ticket_price),
                        },
                        "tickets": tickets,
                        "ticket_price": Decimal128(ticket_price),
                        "total_price": Decimal128(total_price),
                        "booking_date": now,
                        "status": "confirmed",
                        "idempotency_key": idempotency_key,
                        "created_at": now,
                        "updated_at": now,
                        "cancelled_at": None,
                    }
                    result = self._bookings.insert_one(
                        mongo_doc,
                        session=session,
                    )
                    created = _from_booking_doc(
                        {**mongo_doc, "_id": result.inserted_id},
                    )
                    assert created is not None
                    return created, True
        except DuplicateKeyError as exc:
            if idempotency_key is not None:
                existing = self._bookings.find_one(
                    {
                        "user_id": user_id,
                        "idempotency_key": idempotency_key,
                    },
                )
                if existing is not None:
                    if (
                        existing["event_id"] != event_id
                        or existing["tickets"] != tickets
                    ):
                        raise IdempotencyConflictError from exc
                    parsed = _from_booking_doc(existing)
                    assert parsed is not None
                    return parsed, False
            raise IdempotencyConflictError from exc

    def list_by_user(self, user_id: str) -> list[dict[str, Any]]:
        cursor = self._bookings.find({"user_id": user_id}).sort(
            "booking_date",
            -1,
        )
        return [
            doc
            for raw in cursor
            if (doc := _from_booking_doc(raw)) is not None
        ]

    def find_by_id(self, booking_id: str) -> dict[str, Any] | None:
        if not ObjectId.is_valid(booking_id):
            return None
        return _from_booking_doc(
            self._bookings.find_one({"_id": ObjectId(booking_id)}),
        )

    def cancel_booking_atomic(
        self,
        *,
        booking_id: str,
        user_id: str,
        now: datetime,
    ) -> dict[str, Any]:
        if not ObjectId.is_valid(booking_id):
            raise BookingNotFoundForCancelError

        with (
            self._client.start_session() as session,
            session.start_transaction(),
        ):
                booking = self._bookings.find_one(
                    {"_id": ObjectId(booking_id)},
                    session=session,
                )
                if booking is None:
                    raise BookingNotFoundForCancelError
                if booking.get("status") != "confirmed":
                    raise BookingAlreadyCancelledError

                event = self._events.find_one(
                    {"_id": ObjectId(booking["event_id"])},
                    session=session,
                )
                event_date = (
                    ensure_utc_datetime(event["event_date"])
                    if event is not None
                    else ensure_utc_datetime(
                        booking["event_snapshot"]["event_date"],
                    )
                )
                if event_date <= now:
                    raise EventStartedError

                updated_booking = self._bookings.find_one_and_update(
                    {
                        "_id": ObjectId(booking_id),
                        "user_id": user_id,
                        "status": "confirmed",
                    },
                    {
                        "$set": {
                            "status": "cancelled",
                            "cancelled_at": now,
                            "updated_at": now,
                        },
                    },
                    return_document=ReturnDocument.AFTER,
                    session=session,
                )
                if updated_booking is None:
                    raise BookingAlreadyCancelledError

                self._events.update_one(
                    {"_id": ObjectId(booking["event_id"])},
                    {
                        "$inc": {"available_seats": booking["tickets"]},
                        "$set": {"updated_at": now},
                    },
                    session=session,
                )
                parsed = _from_booking_doc(updated_booking)
                assert parsed is not None
                return parsed
