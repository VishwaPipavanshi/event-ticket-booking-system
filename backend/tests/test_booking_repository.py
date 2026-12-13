from datetime import UTC, datetime, timedelta
from decimal import Decimal
from unittest.mock import MagicMock, Mock

import pytest
from bson import Decimal128, ObjectId

from app.bookings.repository import (
    InsufficientSeatsError,
    MongoBookingRepository,
)


def _mock_db_with_session() -> tuple[Mock, Mock, Mock, MagicMock]:
    events_collection = Mock()
    bookings_collection = Mock()
    session = MagicMock()
    session.__enter__.return_value = session
    session.start_transaction.return_value = MagicMock()
    client = Mock()
    client.start_session.return_value = session
    database = MagicMock()
    database.client = client
    database.__getitem__.side_effect = lambda name: (
        events_collection if name == "events" else bookings_collection
    )
    return database, events_collection, bookings_collection, session


def test_booking_repository_creates_expected_indexes() -> None:
    database, _, bookings_collection, _ = _mock_db_with_session()
    repository = MongoBookingRepository(database)

    repository.ensure_indexes()

    assert bookings_collection.create_index.call_count == 2


def test_booking_repository_uses_atomic_seat_condition_and_decimal128() -> None:
    database, events_collection, bookings_collection, session = (
        _mock_db_with_session()
    )
    event_id = ObjectId()
    now = datetime.now(UTC)
    events_collection.find_one_and_update.return_value = {
        "_id": event_id,
        "event_code": "EVT-1",
        "name": "Concert",
        "venue": "Arena",
        "event_date": now + timedelta(days=5),
        "ticket_price": Decimal128("25.50"),
        "total_seats": 10,
        "available_seats": 8,
    }
    bookings_collection.insert_one.return_value = Mock(inserted_id=ObjectId())
    repository = MongoBookingRepository(database)

    booking, created = repository.create_booking_atomic(
        user_id="user-1",
        event_id=str(event_id),
        tickets=2,
        now=now,
    )

    assert created is True
    assert booking["total_price"] == Decimal("51.00")
    inserted_doc = bookings_collection.insert_one.call_args.args[0]
    assert isinstance(inserted_doc["ticket_price"], Decimal128)
    assert isinstance(inserted_doc["total_price"], Decimal128)
    query_filter = events_collection.find_one_and_update.call_args.args[0]
    assert query_filter["available_seats"] == {"$gte": 2}
    session.start_transaction.assert_called_once()


def test_booking_repository_raises_insufficient_seats_when_update_misses() -> None:
    database, events_collection, _, _ = _mock_db_with_session()
    event_id = ObjectId()
    now = datetime.now(UTC)
    events_collection.find_one_and_update.return_value = None
    events_collection.find_one.return_value = {
        "_id": event_id,
        "is_deleted": False,
        "event_date": now + timedelta(days=5),
        "available_seats": 1,
    }
    repository = MongoBookingRepository(database)

    with pytest.raises(InsufficientSeatsError):
        repository.create_booking_atomic(
            user_id="user-1",
            event_id=str(event_id),
            tickets=2,
            now=now,
        )
