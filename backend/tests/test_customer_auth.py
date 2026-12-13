import logging
import os
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from app.authentication.dependencies import get_user_repository
from app.authentication.repository import DuplicateEmailError
from bson import ObjectId
from fastapi.testclient import TestClient

from app.main import app


class FakeUserRepository:
    def __init__(self) -> None:
        self.records: list[dict[str, Any]] = []
        self.failure: Exception | None = None

    def ensure_indexes(self) -> None:
        return None

    def create_customer(self, data: dict[str, Any]) -> dict[str, Any]:
        if self.failure:
            raise self.failure
        if any(record["email"] == data["email"] for record in self.records):
            raise DuplicateEmailError

        record = {**data, "_id": ObjectId()}
        self.records.append(record)
        return record

    def find_by_email(self, email: str) -> dict[str, Any] | None:
        if self.failure:
            raise self.failure
        return next(
            (record for record in self.records if record["email"] == email),
            None,
        )

    def find_by_id(self, customer_id: str) -> dict[str, Any] | None:
        if self.failure:
            raise self.failure
        return next(
            (
                record
                for record in self.records
                if str(record["_id"]) == customer_id
            ),
            None,
        )


@pytest.fixture
def repository() -> FakeUserRepository:
    return FakeUserRepository()


@pytest.fixture
def client(repository: FakeUserRepository):
    app.dependency_overrides[get_user_repository] = lambda: repository
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def register(
    client: TestClient,
    email: str = "customer@example.com",
    password: str = "StrongPass1",
) -> dict[str, Any]:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": password},
    )
    assert response.status_code == 201
    return response.json()


def login(
    client: TestClient,
    email: str = "customer@example.com",
    password: str = "StrongPass1",
) -> dict[str, Any]:
    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return response.json()


def test_valid_registration_succeeds_and_hashes_password(
    client: TestClient,
    repository: FakeUserRepository,
) -> None:
    response = client.post(
        "/api/auth/register",
        json={"email": "Customer@Example.com", "password": "StrongPass1"},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["customer"]["email"] == "customer@example.com"
    assert body["customer"]["role"] == "customer"
    assert body["customer"]["status"] == "active"
    assert "password_hash" not in body["customer"]
    assert "password" not in body["customer"]

    stored = repository.records[0]
    assert stored["password_hash"] != "StrongPass1"
    assert "$argon2" in stored["password_hash"]
    assert stored["password_hash"] != "StrongPass1"


def test_duplicate_normalized_email_is_rejected(
    client: TestClient,
) -> None:
    register(client)

    response = client.post(
        "/api/auth/register",
        json={"email": "CUSTOMER@example.com", "password": "AnotherPass2"},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "A customer with this email already exists"


@pytest.mark.parametrize(
    ("payload", "expected_field"),
    [
        ({"email": "not-an-email", "password": "StrongPass1"}, "email"),
        ({"email": "customer@example.com"}, "password"),
        ({"password": "StrongPass1"}, "email"),
        ({"email": "customer@example.com", "password": ""}, "password"),
        ({"email": "customer@example.com", "password": "weakpass"}, "password"),
        (
            {
                "email": "customer@example.com",
                "password": "StrongPass1",
                "role": "super_admin",
            },
            "role",
        ),
    ],
)
def test_registration_rejects_invalid_input(
    client: TestClient,
    payload: dict[str, str],
    expected_field: str,
) -> None:
    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 422
    assert expected_field in str(response.json()["detail"])


def test_login_returns_customer_jwt(client: TestClient) -> None:
    registered = register(client)
    response = client.post(
        "/api/auth/login",
        json={"email": "CUSTOMER@example.com", "password": "StrongPass1"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"

    payload = jwt.decode(
        body["access_token"],
        os.environ["JWT_SECRET_KEY"],
        algorithms=["HS256"],
        options={"require": ["exp", "iat", "sub", "role", "type"]},
    )
    assert payload["sub"] == registered["customer"]["id"]
    assert payload["role"] == "customer"
    assert payload["type"] == "customer"


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("customer@example.com", "WrongPass1"),
        ("unknown@example.com", "StrongPass1"),
    ],
)
def test_invalid_login_uses_safe_error(
    client: TestClient,
    email: str,
    password: str,
) -> None:
    register(client)

    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_invalid_login_input_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"email": "not-an-email", "password": ""},
    )

    assert response.status_code == 422


def test_inactive_customer_cannot_login(
    client: TestClient,
    repository: FakeUserRepository,
) -> None:
    register(client)
    repository.records[0]["status"] = "inactive"

    response = client.post(
        "/api/auth/login",
        json={"email": "customer@example.com", "password": "StrongPass1"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_valid_token_returns_current_customer(client: TestClient) -> None:
    registered = register(client)
    token = login(client)["access_token"]

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == registered["customer"]["id"]
    assert body["email"] == "customer@example.com"
    assert body["role"] == "customer"
    assert "password_hash" not in body


@pytest.mark.parametrize(
    "authorization",
    [None, "Bearer invalid-token"],
)
def test_missing_or_invalid_token_is_rejected(
    client: TestClient,
    authorization: str | None,
) -> None:
    headers = {"Authorization": authorization} if authorization else {}

    response = client.get("/api/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


def test_expired_token_is_rejected(client: TestClient) -> None:
    now = datetime.now(UTC)
    token = jwt.encode(
        {
            "sub": str(ObjectId()),
            "role": "customer",
            "type": "customer",
            "iat": now - timedelta(minutes=2),
            "exp": now - timedelta(minutes=1),
        },
        os.environ["JWT_SECRET_KEY"],
        algorithm="HS256",
    )

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


def test_admin_token_is_rejected_for_customer_endpoint(
    client: TestClient,
) -> None:
    now = datetime.now(UTC)
    token = jwt.encode(
        {
            "sub": str(ObjectId()),
            "role": "super_admin",
            "type": "admin",
            "iat": now,
            "exp": now + timedelta(minutes=5),
        },
        os.environ["JWT_SECRET_KEY"],
        algorithm="HS256",
    )

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


def test_invalid_signature_is_rejected(client: TestClient) -> None:
    now = datetime.now(UTC)
    token = jwt.encode(
        {
            "sub": str(ObjectId()),
            "role": "customer",
            "type": "customer",
            "iat": now,
            "exp": now + timedelta(minutes=5),
        },
        "different-test-secret-with-at-least-32-bytes!",
        algorithm="HS256",
    )

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


def test_password_is_not_written_to_logs(
    client: TestClient,
    caplog: pytest.LogCaptureFixture,
) -> None:
    register(client)
    caplog.set_level(logging.INFO)

    client.post(
        "/api/auth/login",
        json={"email": "customer@example.com", "password": "WrongPass1"},
    )

    assert "WrongPass1" not in caplog.text


def test_internal_database_errors_are_not_exposed(
    client: TestClient,
    repository: FakeUserRepository,
) -> None:
    repository.failure = RuntimeError("sensitive database details")

    response = client.post(
        "/api/auth/login",
        json={"email": "customer@example.com", "password": "StrongPass1"},
    )

    assert response.status_code == 500
    assert response.json()["detail"] == "Internal server error"
    assert "sensitive database details" not in response.text


def test_registration_supports_optional_full_name_and_timestamps(
    client: TestClient,
    repository: FakeUserRepository,
) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Jane Doe",
            "email": "  Jane.Doe@Example.com ",
            "password": "StrongPass1",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["customer"]["full_name"] == "Jane Doe"
    assert body["customer"]["email"] == "jane.doe@example.com"
    stored = repository.records[0]
    assert stored["normalized_email"] == "jane.doe@example.com"
    assert stored["created_at"] is not None
    assert stored["updated_at"] is not None


def test_non_bearer_scheme_is_rejected(client: TestClient) -> None:
    response = client.get(
        "/api/auth/me",
        headers={"Authorization": "Basic dXNlcjpwYXNz"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


def test_token_for_missing_or_inactive_customer_is_rejected(
    client: TestClient,
    repository: FakeUserRepository,
) -> None:
    register(client)
    token = login(client)["access_token"]
    repository.records[0]["status"] = "inactive"

    inactive_response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert inactive_response.status_code == 401
    assert inactive_response.json()["detail"] == "Could not validate credentials"

    repository.records.clear()
    missing_response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert missing_response.status_code == 401
    assert missing_response.json()["detail"] == "Could not validate credentials"
