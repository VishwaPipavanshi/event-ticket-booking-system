from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.authentication.admin_dependencies import (
    get_admin_auth_service,
    get_current_admin,
    require_super_admin,
)
from app.authentication.admin_schemas import (
    AdminApprovalListResponse,
    AdminApprovalUpdateRequest,
    AdminApprovalUpdateResponse,
    AdminLoginRequest,
    AdminPublic,
    AdminRegisterRequest,
    AdminRegisterResponse,
    ApprovalStatus,
)
from app.authentication.admin_service import (
    AdminAccessDeniedError,
    AdminAlreadyExistsError,
    AdminApplicationConflictError,
    AdminAuthService,
    AdminNotFoundError,
    InvalidAdminCredentialsError,
)
from app.authentication.schemas import TokenResponse

router = APIRouter(prefix="/api/admin", tags=["Admin Authentication"])


@router.post(
    "/auth/register",
    response_model=AdminRegisterResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_admin(
    payload: AdminRegisterRequest,
    service: Annotated[AdminAuthService, Depends(get_admin_auth_service)],
) -> AdminRegisterResponse:
    """Submit a new administrator registration for approval."""
    try:
        admin = service.register_admin(payload)
    except AdminAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return AdminRegisterResponse(admin=admin)


@router.post(
    "/auth/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
)
def login_admin(
    payload: AdminLoginRequest,
    service: Annotated[AdminAuthService, Depends(get_admin_auth_service)],
) -> TokenResponse:
    """Authenticate an approved active administrator and issue a JWT."""
    try:
        return service.authenticate_admin(payload)
    except InvalidAdminCredentialsError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except AdminAccessDeniedError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(exc),
        ) from exc


@router.get(
    "/auth/me",
    response_model=AdminPublic,
    status_code=status.HTTP_200_OK,
)
def read_current_admin(
    current_admin: Annotated[AdminPublic, Depends(get_current_admin)],
) -> AdminPublic:
    """Return the currently authenticated administrator profile."""
    return current_admin


@router.get(
    "/approvals",
    response_model=AdminApprovalListResponse,
    status_code=status.HTTP_200_OK,
)
def list_admin_approvals(
    _super_admin: Annotated[AdminPublic, Depends(require_super_admin)],
    service: Annotated[AdminAuthService, Depends(get_admin_auth_service)],
    approval_status: ApprovalStatus | None = None,
) -> AdminApprovalListResponse:
    """List administrator applications for super_admin review."""
    return AdminApprovalListResponse(
        admins=service.list_applications(approval_status=approval_status),
    )


@router.patch(
    "/approvals/{admin_id}",
    response_model=AdminApprovalUpdateResponse,
    status_code=status.HTTP_200_OK,
)
def update_admin_approval(
    admin_id: str,
    payload: AdminApprovalUpdateRequest,
    super_admin: Annotated[AdminPublic, Depends(require_super_admin)],
    service: Annotated[AdminAuthService, Depends(get_admin_auth_service)],
) -> AdminApprovalUpdateResponse:
    """Approve or reject a pending administrator application."""
    try:
        updated = service.review_application(
            admin_id,
            approval_status=payload.approval_status,
            reviewer=super_admin,
        )
    except AdminNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except AdminApplicationConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return AdminApprovalUpdateResponse(admin=updated)
