from datetime import UTC, datetime, timedelta
from decimal import Decimal
from unittest.mock import Mock

import pytest
from bson import Decimal128, ObjectId
from pymongo.errors import DuplicateKeyError

from app.events.repository import DuplicateEventCodeError, MongoEventRepository


def test_event_repository_creates_unique_event_code_index() -> None:
    collection = Mock()
    repository = MongoEventRepository(collection)

    repository.ensure_indexes()

    collection.create_index.assert_called_once_with("event_code", unique=True)


def test_event_repository_converts_decimal_to_decimal128_on_create() -> None:
    collection = Mock()
    inserted_id = ObjectId()
    collection.insert_one.return_value = Mock(inserted_id=inserted_id)
    repository = MongoEventRepository(collection)

    created = repository.create_event(
        {
            "event_code": "EVT-1",
            "name": "Concert",
            "venue": "Hall",
            "category": "concert",
            "event_date": datetime.now(UTC) + timedelta(days=5),
            "ticket_price": Decimal("25.50"),
            "total_seats": 100,
            "available_seats": 100,
            "is_deleted": False,
        },
    )

    inserted_doc = collection.insert_one.call_args.args[0]
    assert isinstance(inserted_doc["ticket_price"], Decimal128)
    assert created["ticket_price"] == Decimal("25.50")


def test_event_repository_maps_duplicate_key_to_domain_error() -> None:
    collection = Mock()
    collection.insert_one.side_effect = DuplicateKeyError("duplicate")
    repository = MongoEventRepository(collection)

    with pytest.raises(DuplicateEventCodeError):
        repository.create_event(
            {
                "event_code": "EVT-1",
                "ticket_price": Decimal("10.00"),
            },
        )


def test_event_repository_returns_none_for_invalid_object_id() -> None:
    collection = Mock()
    repository = MongoEventRepository(collection)

    assert repository.find_by_id("invalid-id") is None
    collection.find_one.assert_not_called()


def test_event_repository_increments_seats_atomically() -> None:
    event_id = ObjectId()
    now = datetime.now(UTC)
    collection = Mock()
    collection.find_one_and_update.return_value = {
        "_id": event_id,
        "event_code": "EVT-1",
        "ticket_price": Decimal128("15.00"),
        "total_seats": 150,
        "available_seats": 150,
    }
    repository = MongoEventRepository(collection)

    updated = repository.add_seats(str(event_id), seats=50, updated_at=now)

    assert updated is not None
    assert updated["total_seats"] == 150
    assert updated["ticket_price"] == Decimal("15.00")
    collection.find_one_and_update.assert_called_once()
