import argparse
import os
from datetime import UTC, datetime
from typing import Any

from app.authentication.admin_repository import (
    AdminRepository,
    MongoAdminRepository,
)
from app.authentication.admin_schemas import AdminPublic, AdminRegisterRequest
from app.authentication.admin_service import _to_admin_public
from app.authentication.schemas import normalize_email
from app.authentication.security import hash_password
from app.database.env import load_project_env
from app.database.mongo import get_database


def ensure_super_admin(
    repository: AdminRepository,
    *,
    email: str,
    password: str,
    full_name: str = "Platform Super Admin",
) -> AdminPublic:
    """Create an approved, active super_admin idempotently."""
    validated = AdminRegisterRequest(
        email=email,
        password=password,
        full_name=full_name,
    )
    normalized = normalize_email(str(validated.email))
    existing = repository.find_by_email(normalized)
    if existing is not None:
        if (
            existing.get("role") == "super_admin"
            and existing.get("approval_status") == "approved"
            and existing.get("account_status") == "active"
        ):
            return _to_admin_public(existing)
        raise ValueError(
            "An administrator with this email already exists in a different state",
        )

    now = datetime.now(UTC)
    document: dict[str, Any] = {
        "email": normalized,
        "normalized_email": normalized,
        "password_hash": hash_password(validated.password),
        "role": "super_admin",
        "approval_status": "approved",
        "account_status": "active",
        "approved_by": "system",
        "approved_at": now,
        "created_at": now,
        "updated_at": now,
    }
    if validated.full_name is not None:
        document["full_name"] = validated.full_name

    created = repository.create_admin(document)
    return _to_admin_public(created)


def main() -> None:
    """CLI entry point to seed an initial super_admin in MongoDB."""
    load_project_env()
    parser = argparse.ArgumentParser(
        description="Seed an initial approved super_admin account.",
    )
    parser.add_argument(
        "--email",
        default=os.getenv("SUPER_ADMIN_EMAIL"),
        help="Super admin email (or set SUPER_ADMIN_EMAIL)",
    )
    parser.add_argument(
        "--password",
        default=os.getenv("SUPER_ADMIN_PASSWORD"),
        help="Super admin password (or set SUPER_ADMIN_PASSWORD)",
    )
    parser.add_argument(
        "--full-name",
        default=os.getenv("SUPER_ADMIN_FULL_NAME", "Platform Super Admin"),
        help="Super admin display name",
    )
    args = parser.parse_args()
    if not args.email or not args.password:
        raise SystemExit(
            "Both --email/--password (or SUPER_ADMIN_EMAIL/SUPER_ADMIN_PASSWORD) "
            "are required.",
        )

    repository = MongoAdminRepository(get_database()["admins"])
    repository.ensure_indexes()
    admin = ensure_super_admin(
        repository,
        email=args.email,
        password=args.password,
        full_name=args.full_name,
    )
    print(f"Super admin ready: id={admin.id} email={admin.email}")


if __name__ == "__main__":
    main()
