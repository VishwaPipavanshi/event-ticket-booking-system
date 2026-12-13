import logging
from datetime import UTC, datetime
from typing import Any

from app.authentication.repository import DuplicateEmailError, UserRepository
from app.authentication.schemas import (
    CustomerLoginRequest,
    CustomerPublic,
    CustomerRegisterRequest,
    TokenResponse,
    normalize_email,
)
from app.authentication.security import (
    TokenValidationError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)

logger = logging.getLogger(__name__)


class CustomerAlreadyExistsError(Exception):
    """Raised when registering with an email already in use."""


class InvalidCredentialsError(Exception):
    """Raised when login credentials are invalid or account is inactive."""


class TokenCredentialsError(Exception):
    """Raised when bearer token authentication fails."""


def _to_customer_public(record: dict[str, Any]) -> CustomerPublic:
    return CustomerPublic(
        id=str(record["_id"]),
        email=record["email"],
        role="customer",
        status=record.get("status", "active"),
        full_name=record.get("full_name"),
    )


class CustomerAuthService:
    """Business logic for customer registration, login, and identity checks."""

    def __init__(self, repository: UserRepository) -> None:
        self._repository = repository

    def register_customer(
        self,
        payload: CustomerRegisterRequest,
    ) -> CustomerPublic:
        normalized = normalize_email(str(payload.email))
        if self._repository.find_by_email(normalized) is not None:
            raise CustomerAlreadyExistsError(
                "A customer with this email already exists",
            )

        now = datetime.now(UTC)
        document: dict[str, Any] = {
            "email": normalized,
            "normalized_email": normalized,
            "password_hash": hash_password(payload.password),
            "role": "customer",
            "status": "active",
            "created_at": now,
            "updated_at": now,
        }
        if payload.full_name is not None:
            document["full_name"] = payload.full_name

        try:
            created = self._repository.create_customer(document)
        except DuplicateEmailError as exc:
            raise CustomerAlreadyExistsError(
                "A customer with this email already exists",
            ) from exc

        logger.info("Registered customer account id=%s", str(created["_id"]))
        return _to_customer_public(created)

    def authenticate_customer(
        self,
        payload: CustomerLoginRequest,
    ) -> TokenResponse:
        normalized = normalize_email(str(payload.email))
        customer = self._repository.find_by_email(normalized)

        if (
            customer is None
            or customer.get("role") != "customer"
            or customer.get("status") != "active"
            or not verify_password(
                payload.password,
                customer.get("password_hash", ""),
            )
        ):
            logger.warning("Failed customer login attempt")
            raise InvalidCredentialsError("Invalid email or password")

        token = create_access_token(
            subject=str(customer["_id"]),
            role="customer",
            token_type="customer",
        )
        return TokenResponse(access_token=token, token_type="bearer")

    def get_customer_from_token(self, token: str) -> CustomerPublic:
        try:
            claims = decode_access_token(token)
        except TokenValidationError as exc:
            raise TokenCredentialsError("Could not validate credentials") from exc

        if claims.get("type") != "customer" or claims.get("role") != "customer":
            raise TokenCredentialsError("Could not validate credentials")

        customer_id = claims.get("sub")
        if not isinstance(customer_id, str) or not customer_id:
            raise TokenCredentialsError("Could not validate credentials")

        customer = self._repository.find_by_id(customer_id)
        if (
            customer is None
            or customer.get("role") != "customer"
            or customer.get("status") != "active"
        ):
            raise TokenCredentialsError("Could not validate credentials")

        return _to_customer_public(customer)
