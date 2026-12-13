from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.authentication.admin_dependencies import get_admin_repository
from app.authentication.bootstrap import ensure_super_admin
from app.main import app, get_cors_origins
from tests.test_admin_auth import FakeAdminRepository


def test_get_cors_origins_parses_comma_separated_frontend_urls(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(
        "FRONTEND_URL",
        "http://localhost:5173, https://app.example.com ",
    )

    assert get_cors_origins() == [
        "http://localhost:5173",
        "https://app.example.com",
    ]


def test_cors_allows_configured_origin_and_blocks_unknown_origin() -> None:
    with TestClient(app) as client:
        allowed = client.options(
            "/api/auth/login",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Authorization,Content-Type",
            },
        )
        assert allowed.status_code == 200
        assert (
            allowed.headers.get("access-control-allow-origin")
            == "http://localhost:5173"
        )

        disallowed = client.options(
            "/api/auth/login",
            headers={
                "Origin": "https://untrusted.example.com",
                "Access-Control-Request-Method": "POST",
            },
        )
        assert "access-control-allow-origin" not in disallowed.headers


def test_ensure_super_admin_creates_approved_admin_and_is_idempotent() -> None:
    repo = FakeAdminRepository()
    app.dependency_overrides[get_admin_repository] = lambda: repo

    try:
        first = ensure_super_admin(
            repo,
            email="SuperAdmin@Example.com",
            password="StrongPassword1",
            full_name="Root Admin",
        )
        second = ensure_super_admin(
            repo,
            email="superadmin@example.com",
            password="StrongPassword1",
            full_name="Root Admin",
        )

        assert first.id == second.id
        assert first.role == "super_admin"
        assert first.approval_status == "approved"
        assert first.account_status == "active"
        assert len(repo.records) == 1

        with TestClient(app) as client:
            login_res = client.post(
                "/api/admin/auth/login",
                json={
                    "email": "superadmin@example.com",
                    "password": "StrongPassword1",
                },
            )
            assert login_res.status_code == 200
            token = login_res.json()["access_token"]

            approvals_res = client.get(
                "/api/admin/approvals",
                headers={"Authorization": f"Bearer {token}"},
            )
            assert approvals_res.status_code == 200
    finally:
        app.dependency_overrides.clear()


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("invalid-email", "StrongPassword1"),
        ("super@example.com", "weak"),
    ],
)
def test_ensure_super_admin_validates_credentials(
    email: str,
    password: str,
) -> None:
    repo: Any = FakeAdminRepository()
    with pytest.raises(ValidationError):
        ensure_super_admin(repo, email=email, password=password)
