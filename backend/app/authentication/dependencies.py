from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.authentication.repository import MongoUserRepository, UserRepository
from app.authentication.schemas import CustomerPublic
from app.authentication.service import (
    CustomerAuthService,
    TokenCredentialsError,
)
from app.database.mongo import get_database

_bearer_scheme = HTTPBearer(auto_error=False)
_indexes_initialized = False


def extract_bearer_token(
    credentials: HTTPAuthorizationCredentials | None,
) -> str:
    """Validate the Bearer Authorization scheme and return the raw JWT."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return credentials.credentials


def get_user_repository() -> UserRepository:
    """Provide a MongoDB-backed user repository with unique indexes ensured."""
    global _indexes_initialized
    repository = MongoUserRepository(get_database()["users"])
    if not _indexes_initialized:
        repository.ensure_indexes()
        _indexes_initialized = True
    return repository


def get_auth_service(
    repository: Annotated[UserRepository, Depends(get_user_repository)],
) -> CustomerAuthService:
    """Provide the customer authentication service."""
    return CustomerAuthService(repository)


def get_current_customer(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(_bearer_scheme),
    ],
    service: Annotated[CustomerAuthService, Depends(get_auth_service)],
) -> CustomerPublic:
    """Authenticate and return the current active customer from a Bearer JWT."""
    token = extract_bearer_token(credentials)

    try:
        return service.get_customer_from_token(token)
    except TokenCredentialsError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
