from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from app.events.repository import DuplicateEventCodeError, EventRepository
from app.events.schemas import (
    AddSeatsRequest,
    EventCreateRequest,
    EventPublic,
    EventUpdateRequest,
    ensure_utc_datetime,
)


class EventCodeAlreadyExistsError(Exception):
    """Raised when an event code conflicts with an existing event."""


class EventNotFoundError(Exception):
    """Raised when an event does not exist or has been soft-deleted."""


class EventSeatConflictError(Exception):
    """Raised when total_seats is lowered below already-booked seats."""


class InvalidSearchRangeError(Exception):
    """Raised when search filter bounds are contradictory."""


def _to_event_public(record: dict[str, Any]) -> EventPublic:
    return EventPublic(
        id=str(record["_id"]),
        event_code=record["event_code"],
        name=record["name"],
        venue=record["venue"],
        category=record["category"],
        description=record.get("description"),
        event_date=ensure_utc_datetime(record["event_date"]),
        ticket_price=Decimal(str(record["ticket_price"])),
        total_seats=record["total_seats"],
        available_seats=record["available_seats"],
        created_by=record.get("created_by"),
        created_at=record.get("created_at"),
        updated_at=record.get("updated_at"),
    )


class EventService:
    """Business logic for event creation, search, updates, and seat additions."""

    def __init__(self, repository: EventRepository) -> None:
        self._repository = repository

    def create_event(
        self,
        payload: EventCreateRequest,
        *,
        created_by: str,
    ) -> EventPublic:
        if self._repository.find_by_event_code(payload.event_code) is not None:
            raise EventCodeAlreadyExistsError(
                "An event with this event code already exists",
            )

        now = datetime.now(UTC)
        document: dict[str, Any] = {
            "event_code": payload.event_code,
            "name": payload.name,
            "venue": payload.venue,
            "category": payload.category,
            "description": payload.description,
            "event_date": payload.event_date,
            "ticket_price": payload.ticket_price,
            "total_seats": payload.total_seats,
            "available_seats": payload.available_seats,
            "created_by": created_by,
            "is_deleted": False,
            "deleted_at": None,
            "created_at": now,
            "updated_at": now,
        }
        try:
            created = self._repository.create_event(document)
        except DuplicateEventCodeError as exc:
            raise EventCodeAlreadyExistsError(
                "An event with this event code already exists",
            ) from exc
        return _to_event_public(created)

    def list_upcoming_events(self) -> list[EventPublic]:
        records = self._repository.list_upcoming(datetime.now(UTC))
        return [_to_event_public(record) for record in records]

    def search_events(
        self,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[EventPublic]:
        normalized_start = (
            ensure_utc_datetime(start_date) if start_date is not None else None
        )
        normalized_end = (
            ensure_utc_datetime(end_date) if end_date is not None else None
        )
        if (
            normalized_start is not None
            and normalized_end is not None
            and normalized_start > normalized_end
        ):
            raise InvalidSearchRangeError(
                "start_date cannot be after end_date",
            )
        if (
            min_price is not None
            and max_price is not None
            and min_price > max_price
        ):
            raise InvalidSearchRangeError(
                "min_price cannot be greater than max_price",
            )

        records = self._repository.search_events(
            now=datetime.now(UTC),
            name=name,
            venue=venue,
            category=category,
            start_date=normalized_start,
            end_date=normalized_end,
            min_price=min_price,
            max_price=max_price,
        )
        return [_to_event_public(record) for record in records]

    def get_event(self, event_id: str) -> EventPublic:
        record = self._repository.find_by_id(event_id, include_deleted=False)
        if record is None:
            raise EventNotFoundError("Event not found")
        return _to_event_public(record)

    def update_event(
        self,
        event_id: str,
        payload: EventUpdateRequest,
    ) -> EventPublic:
        existing = self._repository.find_by_id(event_id, include_deleted=False)
        if existing is None:
            raise EventNotFoundError("Event not found")

        updates = payload.model_dump(exclude_unset=True)
        new_code = updates.get("event_code")
        if new_code is not None and new_code != existing["event_code"]:
            conflict = self._repository.find_by_event_code(new_code)
            if conflict is not None and str(conflict["_id"]) != event_id:
                raise EventCodeAlreadyExistsError(
                    "An event with this event code already exists",
                )

        if "total_seats" in updates:
            booked_seats = existing["total_seats"] - existing["available_seats"]
            new_total = updates["total_seats"]
            if new_total < booked_seats:
                raise EventSeatConflictError(
                    "total_seats cannot be less than already booked seats",
                )
            updates["available_seats"] = new_total - booked_seats

        updates["updated_at"] = datetime.now(UTC)
        try:
            updated = self._repository.update_event(event_id, updates)
        except DuplicateEventCodeError as exc:
            raise EventCodeAlreadyExistsError(
                "An event with this event code already exists",
            ) from exc

        if updated is None:
            raise EventNotFoundError("Event not found")
        return _to_event_public(updated)

    def delete_event(self, event_id: str) -> EventPublic:
        deleted = self._repository.soft_delete_event(
            event_id,
            deleted_at=datetime.now(UTC),
        )
        if deleted is None:
            raise EventNotFoundError("Event not found")
        return _to_event_public(deleted)

    def add_seats(
        self,
        event_id: str,
        payload: AddSeatsRequest,
    ) -> EventPublic:
        updated = self._repository.add_seats(
            event_id,
            seats=payload.seats,
            updated_at=datetime.now(UTC),
        )
        if updated is None:
            raise EventNotFoundError("Event not found")
        return _to_event_public(updated)
