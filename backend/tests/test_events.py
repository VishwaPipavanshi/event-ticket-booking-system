import re
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any

import pytest
from bson import ObjectId
from fastapi.testclient import TestClient

from app.authentication.admin_dependencies import get_admin_repository
from app.authentication.dependencies import get_user_repository
from app.authentication.security import create_access_token, hash_password
from app.events.dependencies import get_event_repository
from app.events.repository import DuplicateEventCodeError
from app.main import app


class FakeUserRepository:
    def __init__(self) -> None:
        self.records: list[dict[str, Any]] = []

    def ensure_indexes(self) -> None:
        return None

    def create_customer(self, data: dict[str, Any]) -> dict[str, Any]:
        record = {**data, "_id": ObjectId()}
        self.records.append(record)
        return record

    def find_by_email(self, email: str) -> dict[str, Any] | None:
        return next((r for r in self.records if r["email"] == email), None)

    def find_by_id(self, customer_id: str) -> dict[str, Any] | None:
        return next(
            (r for r in self.records if str(r["_id"]) == customer_id),
            None,
        )


class FakeAdminRepository:
    def __init__(self) -> None:
        self.records: list[dict[str, Any]] = []

    def ensure_indexes(self) -> None:
        return None

    def create_admin(self, data: dict[str, Any]) -> dict[str, Any]:
        record = {**data, "_id": ObjectId()}
        self.records.append(record)
        return record

    def find_by_email(self, normalized_email: str) -> dict[str, Any] | None:
        return next(
            (
                r
                for r in self.records
                if r["normalized_email"] == normalized_email
            ),
            None,
        )

    def find_by_id(self, admin_id: str) -> dict[str, Any] | None:
        return next(
            (r for r in self.records if str(r["_id"]) == admin_id),
            None,
        )

    def list_applications(
        self,
        approval_status: str | None = None,
    ) -> list[dict[str, Any]]:
        return list(self.records)

    def update_approval_status(self, *args: Any, **kwargs: Any) -> None:
        return None


class FakeEventRepository:
    def __init__(self) -> None:
        self.records: list[dict[str, Any]] = []
        self.failure: Exception | None = None

    def ensure_indexes(self) -> None:
        return None

    def create_event(self, data: dict[str, Any]) -> dict[str, Any]:
        if self.failure:
            raise self.failure
        if any(r["event_code"] == data["event_code"] for r in self.records):
            raise DuplicateEventCodeError
        record = {**data, "_id": ObjectId()}
        self.records.append(record)
        return record

    def find_by_id(
        self,
        event_id: str,
        *,
        include_deleted: bool = False,
    ) -> dict[str, Any] | None:
        if self.failure:
            raise self.failure
        for record in self.records:
            if str(record["_id"]) != event_id:
                continue
            if not include_deleted and record.get("is_deleted"):
                return None
            return record
        return None

    def find_by_event_code(self, event_code: str) -> dict[str, Any] | None:
        return next(
            (r for r in self.records if r["event_code"] == event_code),
            None,
        )

    def list_upcoming(self, now: datetime) -> list[dict[str, Any]]:
        if self.failure:
            raise self.failure
        upcoming = [
            r
            for r in self.records
            if not r.get("is_deleted") and r["event_date"] >= now
        ]
        return sorted(upcoming, key=lambda r: r["event_date"])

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
        if self.failure:
            raise self.failure
        results: list[dict[str, Any]] = []
        for record in self.records:
            if record.get("is_deleted") or record["event_date"] < now:
                continue
            if name and not re.search(
                re.escape(name),
                record["name"],
                re.IGNORECASE,
            ):
                continue
            if venue and not re.search(
                re.escape(venue),
                record["venue"],
                re.IGNORECASE,
            ):
                continue
            if category and record["category"] != category.strip().lower():
                continue
            if start_date and record["event_date"] < start_date:
                continue
            if end_date and record["event_date"] > end_date:
                continue
            price = Decimal(str(record["ticket_price"]))
            if min_price is not None and price < min_price:
                continue
            if max_price is not None and price > max_price:
                continue
            results.append(record)
        return sorted(results, key=lambda r: r["event_date"])

    def update_event(
        self,
        event_id: str,
        updates: dict[str, Any],
    ) -> dict[str, Any] | None:
        if self.failure:
            raise self.failure
        record = self.find_by_id(event_id, include_deleted=False)
        if record is None:
            return None
        new_code = updates.get("event_code")
        if new_code and any(
            r["event_code"] == new_code and str(r["_id"]) != event_id
            for r in self.records
        ):
            raise DuplicateEventCodeError
        record.update(updates)
        return record

    def soft_delete_event(
        self,
        event_id: str,
        *,
        deleted_at: datetime,
    ) -> dict[str, Any] | None:
        record = self.find_by_id(event_id, include_deleted=False)
        if record is None:
            return None
        record["is_deleted"] = True
        record["deleted_at"] = deleted_at
        record["updated_at"] = deleted_at
        return record

    def add_seats(
        self,
        event_id: str,
        *,
        seats: int,
        updated_at: datetime,
    ) -> dict[str, Any] | None:
        record = self.find_by_id(event_id, include_deleted=False)
        if record is None:
            return None
        record["total_seats"] += seats
        record["available_seats"] += seats
        record["updated_at"] = updated_at
        return record


@pytest.fixture
def user_repository() -> FakeUserRepository:
    return FakeUserRepository()


@pytest.fixture
def admin_repository() -> FakeAdminRepository:
    return FakeAdminRepository()


@pytest.fixture
def event_repository() -> FakeEventRepository:
    return FakeEventRepository()


@pytest.fixture
def client(
    user_repository: FakeUserRepository,
    admin_repository: FakeAdminRepository,
    event_repository: FakeEventRepository,
):
    app.dependency_overrides[get_user_repository] = lambda: user_repository
    app.dependency_overrides[get_admin_repository] = lambda: admin_repository
    app.dependency_overrides[get_event_repository] = lambda: event_repository
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def make_admin_headers(
    admin_repository: FakeAdminRepository,
    *,
    role: str = "event_admin",
    approval_status: str = "approved",
    account_status: str = "active",
) -> dict[str, str]:
    now = datetime.now(UTC)
    admin = admin_repository.create_admin(
        {
            "email": f"{role}_{len(admin_repository.records)}@example.com",
            "normalized_email": (
                f"{role}_{len(admin_repository.records)}@example.com"
            ),
            "password_hash": hash_password("StrongPass1"),
            "role": role,
            "approval_status": approval_status,
            "account_status": account_status,
            "created_at": now,
            "updated_at": now,
        },
    )
    token = create_access_token(
        subject=str(admin["_id"]),
        role=role,
        token_type="admin",
    )
    return {"Authorization": f"Bearer {token}"}


def make_customer_headers(
    user_repository: FakeUserRepository,
) -> dict[str, str]:
    now = datetime.now(UTC)
    customer = user_repository.create_customer(
        {
            "email": f"user_{len(user_repository.records)}@example.com",
            "normalized_email": (
                f"user_{len(user_repository.records)}@example.com"
            ),
            "password_hash": hash_password("StrongPass1"),
            "role": "customer",
            "status": "active",
            "created_at": now,
            "updated_at": now,
        },
    )
    token = create_access_token(
        subject=str(customer["_id"]),
        role="customer",
        token_type="customer",
    )
    return {"Authorization": f"Bearer {token}"}


def future_iso(days: int = 10) -> str:
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def sample_event_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "event_code": "CONF-2027-01",
        "name": "PyCon Global",
        "venue": "Grand Hall",
        "category": "conference",
        "description": "Annual Python conference",
        "event_date": future_iso(10),
        "ticket_price": "49.99",
        "total_seats": 100,
    }
    payload.update(overrides)
    return payload


def test_admin_can_create_event_and_defaults_available_seats(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    headers = make_admin_headers(admin_repository)
    response = client.post(
        "/api/events",
        headers=headers,
        json=sample_event_payload(),
    )

    assert response.status_code == 201
    event = response.json()["event"]
    assert event["event_code"] == "CONF-2027-01"
    assert event["name"] == "PyCon Global"
    assert event["venue"] == "Grand Hall"
    assert event["category"] == "conference"
    assert Decimal(str(event["ticket_price"])) == Decimal("49.99")
    assert event["total_seats"] == 100
    assert event["available_seats"] == 100


def test_duplicate_event_code_is_rejected_on_create(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    headers = make_admin_headers(admin_repository)
    first = client.post(
        "/api/events",
        headers=headers,
        json=sample_event_payload(event_code="EVT-100"),
    )
    assert first.status_code == 201

    duplicate = client.post(
        "/api/events",
        headers=headers,
        json=sample_event_payload(event_code="EVT-100", name="Another Event"),
    )
    assert duplicate.status_code == 409
    assert (
        duplicate.json()["detail"]
        == "An event with this event code already exists"
    )


@pytest.mark.parametrize(
    ("overrides", "expected_field"),
    [
        (
            {"event_date": (datetime.now(UTC) - timedelta(days=1)).isoformat()},
            "event_date",
        ),
        ({"ticket_price": "-5.00"}, "ticket_price"),
        ({"total_seats": 0}, "total_seats"),
        ({"total_seats": -10}, "total_seats"),
        ({"total_seats": 10.5}, "total_seats"),
        ({"event_code": ""}, "event_code"),
    ],
)
def test_event_creation_rejects_invalid_inputs(
    client: TestClient,
    admin_repository: FakeAdminRepository,
    overrides: dict[str, Any],
    expected_field: str,
) -> None:
    headers = make_admin_headers(admin_repository)
    response = client.post(
        "/api/events",
        headers=headers,
        json=sample_event_payload(**overrides),
    )

    assert response.status_code == 422
    assert expected_field in str(response.json()["detail"])


def test_event_endpoints_require_authentication(client: TestClient) -> None:
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events/search").status_code == 401
    assert client.post("/api/events", json=sample_event_payload()).status_code == 401


def test_customer_can_list_and_search_but_cannot_manage_events(
    client: TestClient,
    user_repository: FakeUserRepository,
    admin_repository: FakeAdminRepository,
) -> None:
    admin_headers = make_admin_headers(admin_repository)
    created = client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(),
    ).json()["event"]

    customer_headers = make_customer_headers(user_repository)

    assert client.get("/api/events", headers=customer_headers).status_code == 200
    assert (
        client.get("/api/events/search", headers=customer_headers).status_code
        == 200
    )
    assert (
        client.get(
            f"/api/events/{created['id']}",
            headers=customer_headers,
        ).status_code
        == 200
    )

    assert (
        client.post(
            "/api/events",
            headers=customer_headers,
            json=sample_event_payload(event_code="EVT-999"),
        ).status_code
        == 401
    )
    assert (
        client.put(
            f"/api/events/{created['id']}",
            headers=customer_headers,
            json=sample_event_payload(name="Hacked"),
        ).status_code
        == 401
    )
    assert (
        client.delete(
            f"/api/events/{created['id']}",
            headers=customer_headers,
        ).status_code
        == 401
    )
    assert (
        client.post(
            f"/api/events/{created['id']}/add-seats",
            headers=customer_headers,
            json={"seats": 10},
        ).status_code
        == 401
    )


def test_pending_admin_cannot_manage_or_view_events(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    pending_headers = make_admin_headers(
        admin_repository,
        approval_status="pending",
    )

    assert client.get("/api/events", headers=pending_headers).status_code == 401
    assert (
        client.post(
            "/api/events",
            headers=pending_headers,
            json=sample_event_payload(),
        ).status_code
        == 401
    )


def test_upcoming_list_excludes_past_and_soft_deleted_events(
    client: TestClient,
    user_repository: FakeUserRepository,
    admin_repository: FakeAdminRepository,
    event_repository: FakeEventRepository,
) -> None:
    admin_headers = make_admin_headers(admin_repository)
    customer_headers = make_customer_headers(user_repository)

    soon = client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(
            event_code="SOON-1",
            name="Soon Event",
            event_date=future_iso(3),
        ),
    ).json()["event"]
    later = client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(
            event_code="LATER-1",
            name="Later Event",
            event_date=future_iso(15),
        ),
    ).json()["event"]

    # Seed a past event directly to ensure listing filters it out
    event_repository.create_event(
        {
            "event_code": "PAST-1",
            "name": "Past Event",
            "venue": "Old Hall",
            "category": "concert",
            "event_date": datetime.now(UTC) - timedelta(days=2),
            "ticket_price": Decimal("25.00"),
            "total_seats": 50,
            "available_seats": 50,
            "created_by": "admin-1",
            "is_deleted": False,
            "deleted_at": None,
            "created_at": datetime.now(UTC),
            "updated_at": datetime.now(UTC),
        },
    )

    assert (
        client.delete(
            f"/api/events/{later['id']}",
            headers=admin_headers,
        ).status_code
        == 200
    )

    list_response = client.get("/api/events", headers=customer_headers)
    assert list_response.status_code == 200
    events = list_response.json()["events"]
    assert [e["id"] for e in events] == [soon["id"]]


def test_search_events_filters_by_name_venue_category_date_and_price(
    client: TestClient,
    user_repository: FakeUserRepository,
    admin_repository: FakeAdminRepository,
) -> None:
    admin_headers = make_admin_headers(admin_repository)
    customer_headers = make_customer_headers(user_repository)

    client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(
            event_code="CON-1",
            name="Rock Night Live",
            venue="Arena Stadium",
            category="concert",
            event_date=future_iso(5),
            ticket_price="80.00",
        ),
    )
    client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(
            event_code="SPT-1",
            name="City Marathon",
            venue="Central Park",
            category="sports",
            event_date=future_iso(20),
            ticket_price="25.00",
        ),
    )

    by_name = client.get(
        "/api/events/search?name=rock",
        headers=customer_headers,
    )
    assert by_name.status_code == 200
    assert [e["event_code"] for e in by_name.json()["events"]] == ["CON-1"]

    by_venue_category = client.get(
        "/api/events/search?venue=central&category=Sports",
        headers=customer_headers,
    )
    assert [e["event_code"] for e in by_venue_category.json()["events"]] == [
        "SPT-1",
    ]

    by_price_range = client.get(
        "/api/events/search?min_price=50&max_price=100",
        headers=customer_headers,
    )
    assert [e["event_code"] for e in by_price_range.json()["events"]] == [
        "CON-1",
    ]

    by_date_range = client.get(
        "/api/events/search",
        params={"start_date": future_iso(10), "end_date": future_iso(30)},
        headers=customer_headers,
    )
    assert by_date_range.status_code == 200
    assert [e["event_code"] for e in by_date_range.json()["events"]] == [
        "SPT-1",
    ]


def test_update_event_checks_duplicate_code_and_seat_bounds(
    client: TestClient,
    admin_repository: FakeAdminRepository,
    event_repository: FakeEventRepository,
) -> None:
    admin_headers = make_admin_headers(admin_repository)
    first = client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(event_code="EVT-1", total_seats=100),
    ).json()["event"]
    client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(event_code="EVT-2", total_seats=50),
    )

    duplicate_update = client.put(
        f"/api/events/{first['id']}",
        headers=admin_headers,
        json=sample_event_payload(event_code="EVT-2"),
    )
    assert duplicate_update.status_code == 409

    # Simulate 20 already-booked seats (100 total, 80 available)
    stored = event_repository.find_by_id(first["id"])
    assert stored is not None
    stored["available_seats"] = 80

    too_few_seats = client.put(
        f"/api/events/{first['id']}",
        headers=admin_headers,
        json=sample_event_payload(event_code="EVT-1", total_seats=10),
    )
    assert too_few_seats.status_code == 409

    valid_update = client.put(
        f"/api/events/{first['id']}",
        headers=admin_headers,
        json=sample_event_payload(
            event_code="EVT-1",
            name="Updated PyCon",
            total_seats=120,
        ),
    )
    assert valid_update.status_code == 200
    updated_event = valid_update.json()["event"]
    assert updated_event["name"] == "Updated PyCon"
    assert updated_event["total_seats"] == 120
    assert updated_event["available_seats"] == 100


def test_add_seats_increases_total_and_available_seats(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    admin_headers = make_admin_headers(admin_repository)
    created = client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(total_seats=40),
    ).json()["event"]

    invalid = client.post(
        f"/api/events/{created['id']}/add-seats",
        headers=admin_headers,
        json={"seats": 0},
    )
    assert invalid.status_code == 422

    added = client.post(
        f"/api/events/{created['id']}/add-seats",
        headers=admin_headers,
        json={"seats": 50},
    )
    assert added.status_code == 200
    event = added.json()["event"]
    assert event["total_seats"] == 90
    assert event["available_seats"] == 90


def test_soft_deleted_event_returns_404_on_detail_update_delete_and_add_seats(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    admin_headers = make_admin_headers(admin_repository)
    created = client.post(
        "/api/events",
        headers=admin_headers,
        json=sample_event_payload(),
    ).json()["event"]

    assert (
        client.delete(
            f"/api/events/{created['id']}",
            headers=admin_headers,
        ).status_code
        == 200
    )

    assert (
        client.get(
            f"/api/events/{created['id']}",
            headers=admin_headers,
        ).status_code
        == 404
    )
    assert (
        client.put(
            f"/api/events/{created['id']}",
            headers=admin_headers,
            json=sample_event_payload(),
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/events/{created['id']}",
            headers=admin_headers,
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/events/{created['id']}/add-seats",
            headers=admin_headers,
            json={"seats": 10},
        ).status_code
        == 404
    )
