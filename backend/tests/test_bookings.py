import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any

import pytest
from bson import ObjectId
from fastapi.testclient import TestClient

from app.authentication.admin_dependencies import get_admin_repository
from app.authentication.dependencies import get_user_repository
from app.authentication.security import create_access_token, hash_password
from app.bookings.dependencies import get_booking_repository
from app.bookings.repository import (
    BookingAlreadyCancelledError,
    EventNotFoundForBookingError,
    EventStartedError,
    IdempotencyConflictError,
    InsufficientSeatsError,
)
from app.events.dependencies import get_event_repository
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

    def ensure_indexes(self) -> None:
        return None

    def create_event(self, data: dict[str, Any]) -> dict[str, Any]:
        record = {**data, "_id": ObjectId()}
        self.records.append(record)
        return record

    def find_by_id(
        self,
        event_id: str,
        *,
        include_deleted: bool = False,
    ) -> dict[str, Any] | None:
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
        return [
            r
            for r in self.records
            if not r.get("is_deleted") and r["event_date"] >= now
        ]

    def search_events(self, **kwargs: Any) -> list[dict[str, Any]]:
        return []

    def update_event(
        self,
        event_id: str,
        updates: dict[str, Any],
    ) -> dict[str, Any] | None:
        record = self.find_by_id(event_id, include_deleted=False)
        if record is None:
            return None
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


class FakeBookingRepository:
    def __init__(self, event_repository: FakeEventRepository) -> None:
        self._events = event_repository
        self.records: list[dict[str, Any]] = []
        self._lock = threading.Lock()

    def ensure_indexes(self) -> None:
        return None

    def create_booking_atomic(
        self,
        *,
        user_id: str,
        event_id: str,
        tickets: int,
        now: datetime,
        idempotency_key: str | None = None,
    ) -> tuple[dict[str, Any], bool]:
        with self._lock:
            if idempotency_key is not None:
                existing = next(
                    (
                        r
                        for r in self.records
                        if r["user_id"] == user_id
                        and r.get("idempotency_key") == idempotency_key
                    ),
                    None,
                )
                if existing is not None:
                    if (
                        existing["event_id"] != event_id
                        or existing["tickets"] != tickets
                    ):
                        raise IdempotencyConflictError
                    return dict(existing), False

            event = self._events.find_by_id(event_id, include_deleted=False)
            if event is None:
                raise EventNotFoundForBookingError
            if event["event_date"] <= now:
                raise EventStartedError
            if event["available_seats"] < tickets:
                raise InsufficientSeatsError

            event["available_seats"] -= tickets
            event["updated_at"] = now

            ticket_price = Decimal(str(event["ticket_price"]))
            total_price = (ticket_price * Decimal(tickets)).quantize(
                Decimal("0.01"),
            )
            booking = {
                "_id": ObjectId(),
                "user_id": user_id,
                "event_id": event_id,
                "event_snapshot": {
                    "event_code": event["event_code"],
                    "name": event["name"],
                    "venue": event["venue"],
                    "event_date": event["event_date"],
                    "ticket_price": ticket_price,
                },
                "tickets": tickets,
                "ticket_price": ticket_price,
                "total_price": total_price,
                "booking_date": now,
                "status": "confirmed",
                "idempotency_key": idempotency_key,
                "created_at": now,
                "updated_at": now,
                "cancelled_at": None,
            }
            self.records.append(booking)
            return dict(booking), True

    def list_by_user(self, user_id: str) -> list[dict[str, Any]]:
        return sorted(
            [dict(r) for r in self.records if r["user_id"] == user_id],
            key=lambda r: r["booking_date"],
            reverse=True,
        )

    def find_by_id(self, booking_id: str) -> dict[str, Any] | None:
        return next(
            (dict(r) for r in self.records if str(r["_id"]) == booking_id),
            None,
        )

    def cancel_booking_atomic(
        self,
        *,
        booking_id: str,
        user_id: str,
        now: datetime,
    ) -> dict[str, Any]:
        with self._lock:
            booking = next(
                (r for r in self.records if str(r["_id"]) == booking_id),
                None,
            )
            if booking is None:
                raise EventNotFoundForBookingError
            if booking["status"] != "confirmed":
                raise BookingAlreadyCancelledError

            event = self._events.find_by_id(
                booking["event_id"],
                include_deleted=True,
            )
            event_date = (
                event["event_date"]
                if event is not None
                else booking["event_snapshot"]["event_date"]
            )
            if event_date <= now:
                raise EventStartedError

            booking["status"] = "cancelled"
            booking["cancelled_at"] = now
            booking["updated_at"] = now

            if event is not None:
                event["available_seats"] += booking["tickets"]
                event["updated_at"] = now

            return dict(booking)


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
def booking_repository(
    event_repository: FakeEventRepository,
) -> FakeBookingRepository:
    return FakeBookingRepository(event_repository)


@pytest.fixture
def client(
    user_repository: FakeUserRepository,
    admin_repository: FakeAdminRepository,
    event_repository: FakeEventRepository,
    booking_repository: FakeBookingRepository,
):
    app.dependency_overrides[get_user_repository] = lambda: user_repository
    app.dependency_overrides[get_admin_repository] = lambda: admin_repository
    app.dependency_overrides[get_event_repository] = lambda: event_repository
    app.dependency_overrides[get_booking_repository] = (
        lambda: booking_repository
    )
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def make_customer(
    user_repository: FakeUserRepository,
) -> tuple[str, dict[str, str]]:
    now = datetime.now(UTC)
    customer = user_repository.create_customer(
        {
            "email": f"buyer_{len(user_repository.records)}@example.com",
            "normalized_email": (
                f"buyer_{len(user_repository.records)}@example.com"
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
    return str(customer["_id"]), {"Authorization": f"Bearer {token}"}


def make_admin_headers(admin_repository: FakeAdminRepository) -> dict[str, str]:
    now = datetime.now(UTC)
    admin = admin_repository.create_admin(
        {
            "email": f"admin_{len(admin_repository.records)}@example.com",
            "normalized_email": (
                f"admin_{len(admin_repository.records)}@example.com"
            ),
            "password_hash": hash_password("StrongPass1"),
            "role": "event_admin",
            "approval_status": "approved",
            "account_status": "active",
            "created_at": now,
            "updated_at": now,
        },
    )
    token = create_access_token(
        subject=str(admin["_id"]),
        role="event_admin",
        token_type="admin",
    )
    return {"Authorization": f"Bearer {token}"}


def seed_event(
    event_repository: FakeEventRepository,
    *,
    event_code: str = "EVT-BOOK-1",
    ticket_price: Decimal = Decimal("35.50"),
    total_seats: int = 10,
    available_seats: int = 10,
    event_date: datetime | None = None,
    is_deleted: bool = False,
) -> dict[str, Any]:
    now = datetime.now(UTC)
    return event_repository.create_event(
        {
            "event_code": event_code,
            "name": "Symphony Live",
            "venue": "City Theatre",
            "category": "concert",
            "description": "Evening concert",
            "event_date": event_date or (now + timedelta(days=7)),
            "ticket_price": ticket_price,
            "total_seats": total_seats,
            "available_seats": available_seats,
            "created_by": "admin-1",
            "is_deleted": is_deleted,
            "deleted_at": now if is_deleted else None,
            "created_at": now,
            "updated_at": now,
        },
    )


def test_successful_booking_creates_record_with_snapshot_and_reduces_seats(
    client: TestClient,
    user_repository: FakeUserRepository,
    event_repository: FakeEventRepository,
) -> None:
    user_id, headers = make_customer(user_repository)
    event = seed_event(
        event_repository,
        ticket_price=Decimal("42.50"),
        total_seats=10,
        available_seats=10,
    )

    response = client.post(
        f"/api/events/{event['_id']}/book",
        headers=headers,
        json={"tickets": 3},
    )

    assert response.status_code == 201
    booking = response.json()["booking"]
    assert booking["user_id"] == user_id
    assert booking["event_id"] == str(event["_id"])
    assert booking["tickets"] == 3
    assert Decimal(str(booking["ticket_price"])) == Decimal("42.50")
    assert Decimal(str(booking["total_price"])) == Decimal("127.50")
    assert booking["status"] == "confirmed"
    assert booking["event_snapshot"]["event_code"] == "EVT-BOOK-1"
    assert booking["event_snapshot"]["name"] == "Symphony Live"
    assert event["available_seats"] == 7


@pytest.mark.parametrize("tickets", [0, -2, 1.5, True])
def test_invalid_ticket_quantity_is_rejected_without_changing_seats(
    client: TestClient,
    user_repository: FakeUserRepository,
    event_repository: FakeEventRepository,
    tickets: Any,
) -> None:
    _, headers = make_customer(user_repository)
    event = seed_event(event_repository, available_seats=5, total_seats=5)

    response = client.post(
        f"/api/events/{event['_id']}/book",
        headers=headers,
        json={"tickets": tickets},
    )

    assert response.status_code == 422
    assert event["available_seats"] == 5


def test_booking_more_tickets_than_available_or_sold_out_is_rejected(
    client: TestClient,
    user_repository: FakeUserRepository,
    event_repository: FakeEventRepository,
) -> None:
    _, headers = make_customer(user_repository)
    event = seed_event(event_repository, total_seats=5, available_seats=2)
    sold_out = seed_event(
        event_repository,
        event_code="SOLD-OUT",
        total_seats=5,
        available_seats=0,
    )

    too_many = client.post(
        f"/api/events/{event['_id']}/book",
        headers=headers,
        json={"tickets": 3},
    )
    assert too_many.status_code == 409
    assert event["available_seats"] == 2

    sold_out_res = client.post(
        f"/api/events/{sold_out['_id']}/book",
        headers=headers,
        json={"tickets": 1},
    )
    assert sold_out_res.status_code == 409


def test_past_or_deleted_event_cannot_be_booked(
    client: TestClient,
    user_repository: FakeUserRepository,
    event_repository: FakeEventRepository,
) -> None:
    _, headers = make_customer(user_repository)
    past_event = seed_event(
        event_repository,
        event_code="PAST-EVT",
        event_date=datetime.now(UTC) - timedelta(hours=1),
    )
    deleted_event = seed_event(
        event_repository,
        event_code="DEL-EVT",
        is_deleted=True,
    )

    assert (
        client.post(
            f"/api/events/{past_event['_id']}/book",
            headers=headers,
            json={"tickets": 1},
        ).status_code
        == 409
    )
    assert (
        client.post(
            f"/api/events/{deleted_event['_id']}/book",
            headers=headers,
            json={"tickets": 1},
        ).status_code
        == 404
    )


def test_historical_booking_price_is_unaffected_when_event_price_changes(
    client: TestClient,
    user_repository: FakeUserRepository,
    admin_repository: FakeAdminRepository,
    event_repository: FakeEventRepository,
) -> None:
    _, customer_headers = make_customer(user_repository)
    admin_headers = make_admin_headers(admin_repository)
    event = seed_event(event_repository, ticket_price=Decimal("50.00"))

    book_res = client.post(
        f"/api/events/{event['_id']}/book",
        headers=customer_headers,
        json={"tickets": 2},
    )
    assert book_res.status_code == 201

    # Admin increases ticket price later
    update_res = client.put(
        f"/api/events/{event['_id']}",
        headers=admin_headers,
        json={"ticket_price": "99.00"},
    )
    assert update_res.status_code == 200

    my_bookings = client.get("/api/bookings/me", headers=customer_headers)
    assert my_bookings.status_code == 200
    bookings = my_bookings.json()["bookings"]
    assert len(bookings) == 1
    assert Decimal(str(bookings[0]["ticket_price"])) == Decimal("50.00")
    assert Decimal(str(bookings[0]["total_price"])) == Decimal("100.00")
    assert Decimal(
        str(bookings[0]["event_snapshot"]["ticket_price"]),
    ) == Decimal("50.00")


def test_customers_see_only_their_own_bookings_and_admins_cannot_book(
    client: TestClient,
    user_repository: FakeUserRepository,
    admin_repository: FakeAdminRepository,
    event_repository: FakeEventRepository,
) -> None:
    _, customer_one_headers = make_customer(user_repository)
    _, customer_two_headers = make_customer(user_repository)
    admin_headers = make_admin_headers(admin_repository)
    event = seed_event(event_repository)

    client.post(
        f"/api/events/{event['_id']}/book",
        headers=customer_one_headers,
        json={"tickets": 2},
    )

    two_bookings = client.get("/api/bookings/me", headers=customer_two_headers)
    assert two_bookings.status_code == 200
    assert two_bookings.json()["bookings"] == []

    assert (
        client.post(
            f"/api/events/{event['_id']}/book",
            headers=admin_headers,
            json={"tickets": 1},
        ).status_code
        == 401
    )
    assert client.get("/api/bookings/me", headers=admin_headers).status_code == 401


def test_booking_cancellation_ownership_double_cancel_past_and_seat_restore(
    client: TestClient,
    user_repository: FakeUserRepository,
    event_repository: FakeEventRepository,
) -> None:
    _, owner_headers = make_customer(user_repository)
    _, other_headers = make_customer(user_repository)
    event = seed_event(event_repository, total_seats=10, available_seats=10)

    booking = client.post(
        f"/api/events/{event['_id']}/book",
        headers=owner_headers,
        json={"tickets": 4},
    ).json()["booking"]
    assert event["available_seats"] == 6

    # Non-owner cannot cancel
    forbidden = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=other_headers,
    )
    assert forbidden.status_code == 403
    assert event["available_seats"] == 6

    # Owner cancels successfully and seats are restored
    cancelled = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=owner_headers,
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["booking"]["status"] == "cancelled"
    assert cancelled.json()["booking"]["cancelled_at"] is not None
    assert event["available_seats"] == 10

    # Double cancellation is rejected
    double_cancel = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=owner_headers,
    )
    assert double_cancel.status_code == 409
    assert event["available_seats"] == 10

    # Cancellation after event start is rejected
    started_booking = client.post(
        f"/api/events/{event['_id']}/book",
        headers=owner_headers,
        json={"tickets": 2},
    ).json()["booking"]
    event["event_date"] = datetime.now(UTC) - timedelta(minutes=5)

    after_start = client.post(
        f"/api/bookings/{started_booking['id']}/cancel",
        headers=owner_headers,
    )
    assert after_start.status_code == 409


def test_idempotency_returns_original_booking_or_rejects_mismatched_payload(
    client: TestClient,
    user_repository: FakeUserRepository,
    event_repository: FakeEventRepository,
) -> None:
    _, headers = make_customer(user_repository)
    event_one = seed_event(event_repository, event_code="IDEMP-1")
    event_two = seed_event(event_repository, event_code="IDEMP-2")

    first = client.post(
        f"/api/events/{event_one['_id']}/book",
        headers={**headers, "Idempotency-Key": "order-abc-123"},
        json={"tickets": 2},
    )
    assert first.status_code == 201
    first_id = first.json()["booking"]["id"]
    assert event_one["available_seats"] == 8

    replay = client.post(
        f"/api/events/{event_one['_id']}/book",
        headers={**headers, "Idempotency-Key": "order-abc-123"},
        json={"tickets": 2},
    )
    assert replay.status_code == 200
    assert replay.json()["booking"]["id"] == first_id
    assert event_one["available_seats"] == 8

    diff_tickets = client.post(
        f"/api/events/{event_one['_id']}/book",
        headers={**headers, "Idempotency-Key": "order-abc-123"},
        json={"tickets": 3},
    )
    assert diff_tickets.status_code == 409

    diff_event = client.post(
        f"/api/events/{event_two['_id']}/book",
        headers={**headers, "Idempotency-Key": "order-abc-123"},
        json={"tickets": 2},
    )
    assert diff_event.status_code == 409


def test_concurrent_booking_requests_do_not_overbook(
    client: TestClient,
    user_repository: FakeUserRepository,
    event_repository: FakeEventRepository,
) -> None:
    _, headers_one = make_customer(user_repository)
    _, headers_two = make_customer(user_repository)
    event = seed_event(event_repository, total_seats=2, available_seats=2)

    def attempt_book(auth_headers: dict[str, str]) -> int:
        res = client.post(
            f"/api/events/{event['_id']}/book",
            headers=auth_headers,
            json={"tickets": 2},
        )
        return res.status_code

    with ThreadPoolExecutor(max_workers=2) as executor:
        statuses = list(executor.map(attempt_book, [headers_one, headers_two]))

    assert sorted(statuses) == [201, 409]
    assert event["available_seats"] == 0
