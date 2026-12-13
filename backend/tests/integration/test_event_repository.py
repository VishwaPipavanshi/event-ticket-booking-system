import os
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from pymongo import MongoClient

from app.events.repository import DuplicateEventCodeError, MongoEventRepository

pytestmark = pytest.mark.integration


@pytest.fixture
def mongo_event_repository():
    uri = os.getenv("MONGODB_TEST_URI")
    if not uri:
        pytest.skip("MONGODB_TEST_URI is not configured")

    client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    database_name = f"test_evt_{uuid4().hex[:12]}"
    database = client[database_name]
    repository = MongoEventRepository(database["events"])
    repository.ensure_indexes()

    yield repository

    client.drop_database(database_name)
    client.close()


def test_event_repository_persists_decimal128_and_enforces_unique_code(
    mongo_event_repository: MongoEventRepository,
) -> None:
    now = datetime.now(UTC)
    created = mongo_event_repository.create_event(
        {
            "event_code": "CONF-1",
            "name": "Tech Summit",
            "venue": "Expo Center",
            "category": "conference",
            "event_date": now + timedelta(days=10),
            "ticket_price": Decimal("99.95"),
            "total_seats": 200,
            "available_seats": 200,
            "created_by": "admin-1",
            "is_deleted": False,
            "deleted_at": None,
            "created_at": now,
            "updated_at": now,
        },
    )

    assert created["ticket_price"] == Decimal("99.95")

    with pytest.raises(DuplicateEventCodeError):
        mongo_event_repository.create_event(
            {
                "event_code": "CONF-1",
                "name": "Duplicate Summit",
                "venue": "Expo Center",
                "category": "conference",
                "event_date": now + timedelta(days=12),
                "ticket_price": Decimal("49.00"),
                "total_seats": 50,
                "available_seats": 50,
                "created_by": "admin-1",
                "is_deleted": False,
                "deleted_at": None,
                "created_at": now,
                "updated_at": now,
            },
        )
