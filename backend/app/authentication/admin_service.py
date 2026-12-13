import logging
from datetime import UTC, datetime
from typing import Any

from app.authentication.admin_repository import (
    AdminRepository,
    DuplicateAdminEmailError,
)
from app.authentication.admin_schemas import (
    AdminLoginRequest,
    AdminPublic,
    AdminRegisterRequest,
    ApprovalStatus,
)
from app.authentication.schemas import TokenResponse, normalize_email
from app.authentication.security import (
    TokenValidationError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.authentication.service import TokenCredentialsError

logger = logging.getLogger(__name__)

ALLOWED_ADMIN_ROLES = frozenset({"super_admin", "event_admin"})


class AdminAlreadyExistsError(Exception):
    """Raised when registering an administrator with a duplicate email."""


class InvalidAdminCredentialsError(Exception):
    """Raised when administrator email or password is invalid."""


class AdminAccessDeniedError(Exception):
    """Raised when an administrator lacks approval, active status, or role."""


class AdminNotFoundError(Exception):
    """Raised when a target administrator application cannot be found."""


class AdminApplicationConflictError(Exception):
    """Raised when an application has already been approved or rejected."""


def _to_admin_public(record: dict[str, Any]) -> AdminPublic:
    return AdminPublic(
        id=str(record["_id"]),
        email=record["email"],
        full_name=record.get("full_name"),
        role=record["role"],
        approval_status=record["approval_status"],
        account_status=record["account_status"],
        approved_by=record.get("approved_by"),
        approved_at=record.get("approved_at"),
    )


class AdminAuthService:
    """Business logic for administrator registration, auth, and approvals."""

    def __init__(self, repository: AdminRepository) -> None:
        self._repository = repository

    def register_admin(self, payload: AdminRegisterRequest) -> AdminPublic:
        normalized = normalize_email(str(payload.email))
        if self._repository.find_by_email(normalized) is not None:
            raise AdminAlreadyExistsError(
                "An administrator with this email already exists",
            )

        now = datetime.now(UTC)
        document: dict[str, Any] = {
            "email": normalized,
            "normalized_email": normalized,
            "password_hash": hash_password(payload.password),
            "role": "event_admin",
            "approval_status": "pending",
            "account_status": "active",
            "approved_by": None,
            "approved_at": None,
            "created_at": now,
            "updated_at": now,
        }
        if payload.full_name is not None:
            document["full_name"] = payload.full_name

        try:
            created = self._repository.create_admin(document)
        except DuplicateAdminEmailError as exc:
            raise AdminAlreadyExistsError(
                "An administrator with this email already exists",
            ) from exc

        logger.info("Submitted administrator application id=%s", created["_id"])
        return _to_admin_public(created)

    def authenticate_admin(self, payload: AdminLoginRequest) -> TokenResponse:
        normalized = normalize_email(str(payload.email))
        admin = self._repository.find_by_email(normalized)

        if admin is None or not verify_password(
            payload.password,
            admin.get("password_hash", ""),
        ):
            logger.warning("Failed administrator login attempt")
            raise InvalidAdminCredentialsError("Invalid email or password")

        approval_status = admin.get("approval_status")
        if approval_status == "pending":
            raise AdminAccessDeniedError(
                "Administrator account is pending approval",
            )
        if approval_status == "rejected":
            raise AdminAccessDeniedError(
                "Administrator application has been rejected",
            )
        if approval_status != "approved" or admin.get("account_status") != "active":
            raise AdminAccessDeniedError("Administrator account is not active")

        role = admin.get("role")
        if role not in ALLOWED_ADMIN_ROLES:
            raise AdminAccessDeniedError("Administrator account is not active")

        token = create_access_token(
            subject=str(admin["_id"]),
            role=role,
            token_type="admin",
        )
        return TokenResponse(access_token=token, token_type="bearer")

    def get_admin_from_token(self, token: str) -> AdminPublic:
        try:
            claims = decode_access_token(token)
        except TokenValidationError as exc:
            raise TokenCredentialsError("Could not validate credentials") from exc

        if (
            claims.get("type") != "admin"
            or claims.get("role") not in ALLOWED_ADMIN_ROLES
        ):
            raise TokenCredentialsError("Could not validate credentials")

        admin_id = claims.get("sub")
        if not isinstance(admin_id, str) or not admin_id:
            raise TokenCredentialsError("Could not validate credentials")

        admin = self._repository.find_by_id(admin_id)
        if (
            admin is None
            or admin.get("role") not in ALLOWED_ADMIN_ROLES
            or admin.get("approval_status") != "approved"
            or admin.get("account_status") != "active"
        ):
            raise TokenCredentialsError("Could not validate credentials")

        return _to_admin_public(admin)

    def list_applications(
        self,
        approval_status: ApprovalStatus | None = None,
    ) -> list[AdminPublic]:
        records = self._repository.list_applications(
            approval_status=approval_status,
        )
        return [_to_admin_public(record) for record in records]

    def review_application(
        self,
        admin_id: str,
        *,
        approval_status: ApprovalStatus,
        reviewer: AdminPublic,
    ) -> AdminPublic:
        target = self._repository.find_by_id(admin_id)
        if target is None:
            raise AdminNotFoundError("Administrator application not found")

        if target.get("approval_status") != "pending":
            raise AdminApplicationConflictError(
                "Administrator application has already been processed",
            )

        now = datetime.now(UTC)
        updated = self._repository.update_approval_status(
            admin_id,
            approval_status=approval_status,
            approved_by=reviewer.id,
            approved_at=now,
            updated_at=now,
        )
        if updated is None:
            raise AdminNotFoundError("Administrator application not found")

        logger.info(
            "Administrator application id=%s marked %s by super_admin=%s",
            admin_id,
            approval_status,
            reviewer.id,
        )
        return _to_admin_public(updated)
