import re
from datetime import datetime
from decimal import Decimal
from typing import Any, Protocol

from bson import Decimal128, ObjectId
from pymongo import ReturnDocument
from pymongo.collection import Collection
from pymongo.errors import DuplicateKeyError

from app.events.schemas import ensure_utc_datetime


class DuplicateEventCodeError(Exception):
    """Raised when attempting to insert or update a duplicate event_code."""


class EventRepository(Protocol):
    """Persistence contract for event documents."""

    def ensure_indexes(self) -> None:
        ...

    def create_event(self, data: dict[str, Any]) -> dict[str, Any]:
        ...

    def find_by_id(
        self,
        event_id: str,
        *,
        include_deleted: bool = False,
    ) -> dict[str, Any] | None:
        ...

    def find_by_event_code(self, event_code: str) -> dict[str, Any] | None:
        ...

    def list_upcoming(self, now: datetime) -> list[dict[str, Any]]:
        ...

    def search_events(
        self,
        *,
        now: datetime,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[dict[str, Any]]:
        ...

    def update_event(
        self,
        event_id: str,
        updates: dict[str, Any],
    ) -> dict[str, Any] | None:
        ...

    def soft_delete_event(
        self,
        event_id: str,
        *,
        deleted_at: datetime,
    ) -> dict[str, Any] | None:
        ...

    def add_seats(
        self,
        event_id: str,
        *,
        seats: int,
        updated_at: datetime,
    ) -> dict[str, Any] | None:
        ...


def _to_mongo_fields(data: dict[str, Any]) -> dict[str, Any]:
    converted = dict(data)
    if "ticket_price" in converted and isinstance(
        converted["ticket_price"],
        Decimal,
    ):
        converted["ticket_price"] = Decimal128(converted["ticket_price"])
    return converted


def _from_mongo_doc(document: dict[str, Any] | None) -> dict[str, Any] | None:
    if document is None:
        return None
    converted = dict(document)
    if isinstance(converted.get("ticket_price"), Decimal128):
        converted["ticket_price"] = converted["ticket_price"].to_decimal()
    for date_field in ("event_date", "created_at", "updated_at", "deleted_at"):
        value = converted.get(date_field)
        if isinstance(value, datetime):
            converted[date_field] = ensure_utc_datetime(value)
    return converted


class MongoEventRepository:
    """MongoDB-backed repository for the events collection."""

    def __init__(self, collection: Collection[dict[str, Any]]) -> None:
        self._collection = collection

    def ensure_indexes(self) -> None:
        self._collection.create_index("event_code", unique=True)

    def create_event(self, data: dict[str, Any]) -> dict[str, Any]:
        document = _to_mongo_fields(data)
        try:
            result = self._collection.insert_one(document)
        except DuplicateKeyError as exc:
            raise DuplicateEventCodeError from exc
        created = _from_mongo_doc({**document, "_id": result.inserted_id})
        assert created is not None
        return created

    def find_by_id(
        self,
        event_id: str,
        *,
        include_deleted: bool = False,
    ) -> dict[str, Any] | None:
        if not ObjectId.is_valid(event_id):
            return None
        query: dict[str, Any] = {"_id": ObjectId(event_id)}
        if not include_deleted:
            query["is_deleted"] = {"$ne": True}
        return _from_mongo_doc(self._collection.find_one(query))

    def find_by_event_code(self, event_code: str) -> dict[str, Any] | None:
        return _from_mongo_doc(
            self._collection.find_one({"event_code": event_code}),
        )

    def list_upcoming(self, now: datetime) -> list[dict[str, Any]]:
        cursor = self._collection.find(
            {
                "is_deleted": {"$ne": True},
                "event_date": {"$gte": now},
            },
        ).sort("event_date", 1)
        return [
            doc
            for raw in cursor
            if (doc := _from_mongo_doc(raw)) is not None
        ]

    def search_events(
        self,
        *,
        now: datetime,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[dict[str, Any]]:
        query: dict[str, Any] = {"is_deleted": {"$ne": True}}

        effective_start = (
            max(now, ensure_utc_datetime(start_date))
            if start_date is not None
            else now
        )
        date_filter: dict[str, Any] = {"$gte": effective_start}
        if end_date is not None:
            date_filter["$lte"] = ensure_utc_datetime(end_date)
        query["event_date"] = date_filter

        if name:
            query["name"] = {"$regex": re.escape(name.strip()), "$options": "i"}
        if venue:
            query["venue"] = {
                "$regex": re.escape(venue.strip()),
                "$options": "i",
            }
        if category:
            query["category"] = category.strip().lower()

        price_filter: dict[str, Any] = {}
        if min_price is not None:
            price_filter["$gte"] = Decimal128(min_price)
        if max_price is not None:
            price_filter["$lte"] = Decimal128(max_price)
        if price_filter:
            query["ticket_price"] = price_filter

        cursor = self._collection.find(query).sort("event_date", 1)
        return [
            doc
            for raw in cursor
            if (doc := _from_mongo_doc(raw)) is not None
        ]

    def update_event(
        self,
        event_id: str,
        updates: dict[str, Any],
    ) -> dict[str, Any] | None:
        if not ObjectId.is_valid(event_id):
            return None
        mongo_updates = _to_mongo_fields(updates)
        try:
            updated = self._collection.find_one_and_update(
                {"_id": ObjectId(event_id), "is_deleted": {"$ne": True}},
                {"$set": mongo_updates},
                return_document=ReturnDocument.AFTER,
            )
        except DuplicateKeyError as exc:
            raise DuplicateEventCodeError from exc
        return _from_mongo_doc(updated)

    def soft_delete_event(
        self,
        event_id: str,
        *,
        deleted_at: datetime,
    ) -> dict[str, Any] | None:
        if not ObjectId.is_valid(event_id):
            return None
        deleted = self._collection.find_one_and_update(
            {"_id": ObjectId(event_id), "is_deleted": {"$ne": True}},
            {
                "$set": {
                    "is_deleted": True,
                    "deleted_at": deleted_at,
                    "updated_at": deleted_at,
                },
            },
            return_document=ReturnDocument.AFTER,
        )
        return _from_mongo_doc(deleted)

    def add_seats(
        self,
        event_id: str,
        *,
        seats: int,
        updated_at: datetime,
    ) -> dict[str, Any] | None:
        if not ObjectId.is_valid(event_id):
            return None
        updated = self._collection.find_one_and_update(
            {"_id": ObjectId(event_id), "is_deleted": {"$ne": True}},
            {
                "$inc": {"total_seats": seats, "available_seats": seats},
                "$set": {"updated_at": updated_at},
            },
            return_document=ReturnDocument.AFTER,
        )
        return _from_mongo_doc(updated)
