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
)
from app.authentication.service import TokenCredentialsError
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
