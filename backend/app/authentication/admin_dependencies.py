from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials

from app.authentication.admin_repository import (
    AdminRepository,
    MongoAdminRepository,
)
from app.authentication.admin_schemas import AdminPublic
from app.authentication.admin_service import AdminAuthService
from app.authentication.dependencies import (
    _bearer_scheme,
    extract_bearer_token,
    get_auth_service,
)
from app.authentication.schemas import CustomerPublic
from app.authentication.security import TokenValidationError, decode_access_token
from app.authentication.service import CustomerAuthService, TokenCredentialsError
from app.database.mongo import get_database

_admin_indexes_initialized = False


def get_admin_repository() -> AdminRepository:
    """Provide a MongoDB-backed admin repository with unique indexes ensured."""
    global _admin_indexes_initialized
    repository = MongoAdminRepository(get_database()["admins"])
    if not _admin_indexes_initialized:
        repository.ensure_indexes()
        _admin_indexes_initialized = True
    return repository


def get_admin_auth_service(
    repository: Annotated[AdminRepository, Depends(get_admin_repository)],
) -> AdminAuthService:
    """Provide the administrator authentication service."""
    return AdminAuthService(repository)


def get_current_admin(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(_bearer_scheme),
    ],
    service: Annotated[AdminAuthService, Depends(get_admin_auth_service)],
) -> AdminPublic:
    """Authenticate and return the current approved active administrator."""
    token = extract_bearer_token(credentials)
    try:
        return service.get_admin_from_token(token)
    except TokenCredentialsError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def require_super_admin(
    current_admin: Annotated[AdminPublic, Depends(get_current_admin)],
) -> AdminPublic:
    """Ensure the authenticated administrator has the super_admin role."""
    if current_admin.role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super administrator privileges required",
        )
    return current_admin


def get_current_authenticated_actor(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(_bearer_scheme),
    ],
    customer_service: Annotated[CustomerAuthService, Depends(get_auth_service)],
    admin_service: Annotated[AdminAuthService, Depends(get_admin_auth_service)],
) -> CustomerPublic | AdminPublic:
    """Authenticate either an active customer or an approved active admin."""
    token = extract_bearer_token(credentials)
    try:
        claims = decode_access_token(token)
        token_type = claims.get("type")
        if token_type == "customer":
            return customer_service.get_customer_from_token(token)
        if token_type == "admin":
            return admin_service.get_admin_from_token(token)
    except (TokenValidationError, TokenCredentialsError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
