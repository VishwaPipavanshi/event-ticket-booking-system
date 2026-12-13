import os
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from pymongo import MongoClient

from app.bookings.repository import (
    InsufficientSeatsError,
    MongoBookingRepository,
)
from app.events.repository import MongoEventRepository

pytestmark = pytest.mark.integration


@pytest.fixture
def mongo_booking_env():
    uri = os.getenv("MONGODB_TEST_URI")
    if not uri:
        pytest.skip("MONGODB_TEST_URI is not configured")

    client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    database_name = f"test_book_{uuid4().hex[:12]}"
    database = client[database_name]
    events = MongoEventRepository(database["events"])
    events.ensure_indexes()
    bookings = MongoBookingRepository(database)
    bookings.ensure_indexes()

    yield events, bookings

    client.drop_database(database_name)
    client.close()


def test_mongo_transaction_prevents_overbooking_and_restores_on_cancel(
    mongo_booking_env: tuple[MongoEventRepository, MongoBookingRepository],
) -> None:
    events, bookings = mongo_booking_env
    now = datetime.now(UTC)
    event = events.create_event(
        {
            "event_code": "TXN-EVT-1",
            "name": "Transactional Show",
            "venue": "Main Hall",
            "category": "theatre",
            "event_date": now + timedelta(days=3),
            "ticket_price": Decimal("30.00"),
            "total_seats": 2,
            "available_seats": 2,
            "created_by": "admin-1",
            "is_deleted": False,
            "deleted_at": None,
            "created_at": now,
            "updated_at": now,
        },
    )
    event_id = str(event["_id"])

    def attempt(user_id: str) -> str:
        try:
            bookings.create_booking_atomic(
                user_id=user_id,
                event_id=event_id,
                tickets=2,
                now=now,
            )
            return "ok"
        except InsufficientSeatsError:
            return "insufficient"

    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(attempt, ["user-1", "user-2"]))

    assert sorted(results) == ["insufficient", "ok"]
    updated_event = events.find_by_id(event_id)
    assert updated_event is not None
    assert updated_event["available_seats"] == 0

    winner_bookings = bookings.list_by_user(
        "user-1" if results[0] == "ok" else "user-2",
    )
    assert len(winner_bookings) == 1
    cancelled = bookings.cancel_booking_atomic(
        booking_id=str(winner_bookings[0]["_id"]),
        user_id=winner_bookings[0]["user_id"],
        now=now,
    )
    assert cancelled["status"] == "cancelled"
    restored = events.find_by_id(event_id)
    assert restored is not None
    assert restored["available_seats"] == 2
