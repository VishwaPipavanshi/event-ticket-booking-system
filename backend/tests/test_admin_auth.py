import os
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
import pytest
from bson import ObjectId
from fastapi.testclient import TestClient

from app.authentication.admin_dependencies import get_admin_repository
from app.authentication.admin_repository import DuplicateAdminEmailError
from app.authentication.security import hash_password
from app.main import app


class FakeAdminRepository:
    def __init__(self) -> None:
        self.records: list[dict[str, Any]] = []
        self.failure: Exception | None = None

    def ensure_indexes(self) -> None:
        return None

    def create_admin(self, data: dict[str, Any]) -> dict[str, Any]:
        if self.failure:
            raise self.failure
        if any(
            record["normalized_email"] == data["normalized_email"]
            for record in self.records
        ):
            raise DuplicateAdminEmailError

        record = {**data, "_id": ObjectId()}
        self.records.append(record)
        return record

    def find_by_email(self, normalized_email: str) -> dict[str, Any] | None:
        if self.failure:
            raise self.failure
        return next(
            (
                record
                for record in self.records
                if record["normalized_email"] == normalized_email
            ),
            None,
        )

    def find_by_id(self, admin_id: str) -> dict[str, Any] | None:
        if self.failure:
            raise self.failure
        return next(
            (
                record
                for record in self.records
                if str(record["_id"]) == admin_id
            ),
            None,
        )

    def list_applications(
        self,
        approval_status: str | None = None,
    ) -> list[dict[str, Any]]:
        if self.failure:
            raise self.failure
        if approval_status is None:
            return list(self.records)
        return [
            record
            for record in self.records
            if record.get("approval_status") == approval_status
        ]

    def update_approval_status(
        self,
        admin_id: str,
        *,
        approval_status: str,
        approved_by: str,
        approved_at: datetime,
        updated_at: datetime,
    ) -> dict[str, Any] | None:
        if self.failure:
            raise self.failure
        record = self.find_by_id(admin_id)
        if record is None:
            return None
        record["approval_status"] = approval_status
        record["approved_by"] = approved_by
        record["approved_at"] = approved_at
        record["updated_at"] = updated_at
        return record


@pytest.fixture
def admin_repository() -> FakeAdminRepository:
    return FakeAdminRepository()


@pytest.fixture
def client(admin_repository: FakeAdminRepository):
    app.dependency_overrides[get_admin_repository] = lambda: admin_repository
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def seed_admin(
    repository: FakeAdminRepository,
    *,
    email: str = "super@example.com",
    password: str = "StrongPass1",
    role: str = "super_admin",
    approval_status: str = "approved",
    account_status: str = "active",
    full_name: str = "Super Admin",
) -> dict[str, Any]:
    now = datetime.now(UTC)
    return repository.create_admin(
        {
            "full_name": full_name,
            "email": email,
            "normalized_email": email.strip().lower(),
            "password_hash": hash_password(password),
            "role": role,
            "approval_status": approval_status,
            "account_status": account_status,
            "approved_by": None,
            "approved_at": now if approval_status == "approved" else None,
            "created_at": now,
            "updated_at": now,
        },
    )


def admin_login(
    client: TestClient,
    email: str = "super@example.com",
    password: str = "StrongPass1",
) -> dict[str, Any]:
    response = client.post(
        "/api/admin/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return response.json()


def test_admin_registration_creates_pending_event_admin(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    response = client.post(
        "/api/admin/auth/register",
        json={
            "full_name": "Event Manager",
            "email": "Admin.Applicant@Example.com",
            "password": "StrongPass1",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["admin"]["email"] == "admin.applicant@example.com"
    assert body["admin"]["full_name"] == "Event Manager"
    assert body["admin"]["role"] == "event_admin"
    assert body["admin"]["approval_status"] == "pending"
    assert body["admin"]["account_status"] == "active"
    assert "password_hash" not in body["admin"]

    stored = admin_repository.records[0]
    assert stored["password_hash"] != "StrongPass1"
    assert "$argon2" in stored["password_hash"]


def test_duplicate_admin_email_is_rejected(client: TestClient) -> None:
    first = client.post(
        "/api/admin/auth/register",
        json={"email": "admin@example.com", "password": "StrongPass1"},
    )
    assert first.status_code == 201

    duplicate = client.post(
        "/api/admin/auth/register",
        json={"email": "ADMIN@example.com", "password": "AnotherPass2"},
    )
    assert duplicate.status_code == 409
    assert (
        duplicate.json()["detail"]
        == "An administrator with this email already exists"
    )


@pytest.mark.parametrize(
    ("payload", "expected_field"),
    [
        ({"email": "not-an-email", "password": "StrongPass1"}, "email"),
        ({"email": "admin@example.com", "password": "weak"}, "password"),
        (
            {
                "email": "admin@example.com",
                "password": "StrongPass1",
                "role": "super_admin",
            },
            "role",
        ),
        (
            {
                "email": "admin@example.com",
                "password": "StrongPass1",
                "approval_status": "approved",
            },
            "approval_status",
        ),
    ],
)
def test_admin_registration_rejects_invalid_or_forbidden_fields(
    client: TestClient,
    payload: dict[str, str],
    expected_field: str,
) -> None:
    response = client.post("/api/admin/auth/register", json=payload)

    assert response.status_code == 422
    assert expected_field in str(response.json()["detail"])


def test_pending_admin_cannot_login(client: TestClient) -> None:
    client.post(
        "/api/admin/auth/register",
        json={"email": "pending@example.com", "password": "StrongPass1"},
    )

    response = client.post(
        "/api/admin/auth/login",
        json={"email": "pending@example.com", "password": "StrongPass1"},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Administrator account is pending approval"


def test_rejected_admin_cannot_login(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    seed_admin(
        admin_repository,
        email="rejected@example.com",
        role="event_admin",
        approval_status="rejected",
    )

    response = client.post(
        "/api/admin/auth/login",
        json={"email": "rejected@example.com", "password": "StrongPass1"},
    )

    assert response.status_code == 403
    assert (
        response.json()["detail"]
        == "Administrator application has been rejected"
    )


@pytest.mark.parametrize("account_status", ["suspended", "disabled"])
def test_suspended_or_disabled_admin_cannot_login(
    client: TestClient,
    admin_repository: FakeAdminRepository,
    account_status: str,
) -> None:
    seed_admin(
        admin_repository,
        email="inactive@example.com",
        role="event_admin",
        approval_status="approved",
        account_status=account_status,
    )

    response = client.post(
        "/api/admin/auth/login",
        json={"email": "inactive@example.com", "password": "StrongPass1"},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Administrator account is not active"


def test_pending_admin_with_wrong_password_returns_401(
    client: TestClient,
) -> None:
    client.post(
        "/api/admin/auth/register",
        json={"email": "pending@example.com", "password": "StrongPass1"},
    )

    response = client.post(
        "/api/admin/auth/login",
        json={"email": "pending@example.com", "password": "WrongPassword1"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_approved_admin_login_returns_admin_jwt_and_me_profile(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    seeded = seed_admin(
        admin_repository,
        email="eventadmin@example.com",
        role="event_admin",
        approval_status="approved",
    )

    login_response = admin_login(client, email="EVENTADMIN@example.com")
    assert login_response["token_type"] == "bearer"

    claims = jwt.decode(
        login_response["access_token"],
        os.environ["JWT_SECRET_KEY"],
        algorithms=["HS256"],
        options={"require": ["exp", "iat", "sub", "role", "type"]},
    )
    assert claims["sub"] == str(seeded["_id"])
    assert claims["role"] == "event_admin"
    assert claims["type"] == "admin"

    me_response = client.get(
        "/api/admin/auth/me",
        headers={"Authorization": f"Bearer {login_response['access_token']}"},
    )
    assert me_response.status_code == 200
    me_body = me_response.json()
    assert me_body["id"] == str(seeded["_id"])
    assert me_body["email"] == "eventadmin@example.com"
    assert me_body["role"] == "event_admin"
    assert me_body["approval_status"] == "approved"
    assert me_body["account_status"] == "active"
    assert "password_hash" not in me_body


def test_customer_token_is_rejected_by_admin_routes(
    client: TestClient,
) -> None:
    now = datetime.now(UTC)
    customer_token = jwt.encode(
        {
            "sub": str(ObjectId()),
            "role": "customer",
            "type": "customer",
            "iat": now,
            "exp": now + timedelta(minutes=5),
        },
        os.environ["JWT_SECRET_KEY"],
        algorithm="HS256",
    )
    headers = {"Authorization": f"Bearer {customer_token}"}

    assert client.get("/api/admin/auth/me", headers=headers).status_code == 401
    assert client.get("/api/admin/approvals", headers=headers).status_code == 401
    assert (
        client.patch(
            f"/api/admin/approvals/{ObjectId()}",
            headers=headers,
            json={"approval_status": "approved"},
        ).status_code
        == 401
    )


def test_suspended_admin_existing_token_is_rejected_on_me(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    seeded = seed_admin(
        admin_repository,
        email="eventadmin@example.com",
        role="event_admin",
        approval_status="approved",
    )
    token = admin_login(client, email="eventadmin@example.com")["access_token"]
    seeded["account_status"] = "suspended"

    response = client.get(
        "/api/admin/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


def test_event_admin_cannot_list_or_approve_admins(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    seed_admin(
        admin_repository,
        email="eventadmin@example.com",
        role="event_admin",
        approval_status="approved",
    )
    pending = seed_admin(
        admin_repository,
        email="pending@example.com",
        role="event_admin",
        approval_status="pending",
    )
    token = admin_login(client, email="eventadmin@example.com")["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    list_response = client.get("/api/admin/approvals", headers=headers)
    assert list_response.status_code == 403

    patch_response = client.patch(
        f"/api/admin/approvals/{pending['_id']}",
        headers=headers,
        json={"approval_status": "approved"},
    )
    assert patch_response.status_code == 403


def test_super_admin_can_list_and_approve_or_reject_pending_admins(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    super_admin = seed_admin(admin_repository, email="super@example.com")
    pending_approve = seed_admin(
        admin_repository,
        email="pending1@example.com",
        role="event_admin",
        approval_status="pending",
    )
    pending_reject = seed_admin(
        admin_repository,
        email="pending2@example.com",
        role="event_admin",
        approval_status="pending",
    )

    token = admin_login(client, email="super@example.com")["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    list_response = client.get(
        "/api/admin/approvals?approval_status=pending",
        headers=headers,
    )
    assert list_response.status_code == 200
    applications = list_response.json()["admins"]
    assert {item["email"] for item in applications} == {
        "pending1@example.com",
        "pending2@example.com",
    }

    approve_response = client.patch(
        f"/api/admin/approvals/{pending_approve['_id']}",
        headers=headers,
        json={"approval_status": "approved"},
    )
    assert approve_response.status_code == 200
    approved = approve_response.json()["admin"]
    assert approved["approval_status"] == "approved"
    assert approved["approved_by"] == str(super_admin["_id"])
    assert approved["approved_at"] is not None

    # Newly approved admin can now log in
    new_admin_login = admin_login(client, email="pending1@example.com")
    assert "access_token" in new_admin_login

    reject_response = client.patch(
        f"/api/admin/approvals/{pending_reject['_id']}",
        headers=headers,
        json={"approval_status": "rejected"},
    )
    assert reject_response.status_code == 200
    assert reject_response.json()["admin"]["approval_status"] == "rejected"


def test_super_admin_cannot_reprocess_non_pending_or_missing_application(
    client: TestClient,
    admin_repository: FakeAdminRepository,
) -> None:
    seed_admin(admin_repository, email="super@example.com")
    approved_admin = seed_admin(
        admin_repository,
        email="already@example.com",
        role="event_admin",
        approval_status="approved",
    )
    token = admin_login(client, email="super@example.com")["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    missing = client.patch(
        f"/api/admin/approvals/{ObjectId()}",
        headers=headers,
        json={"approval_status": "approved"},
    )
    assert missing.status_code == 404

    already_decided = client.patch(
        f"/api/admin/approvals/{approved_admin['_id']}",
        headers=headers,
        json={"approval_status": "rejected"},
    )
    assert already_decided.status_code == 409
