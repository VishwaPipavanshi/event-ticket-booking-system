from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.authentication.dependencies import (
    get_auth_service,
    get_current_customer,
)
from app.authentication.schemas import (
    CustomerLoginRequest,
    CustomerPublic,
    CustomerRegisterRequest,
    CustomerRegisterResponse,
    TokenResponse,
)
from app.authentication.service import (
    CustomerAlreadyExistsError,
    CustomerAuthService,
    InvalidCredentialsError,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=CustomerRegisterResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_customer(
    payload: CustomerRegisterRequest,
    service: Annotated[CustomerAuthService, Depends(get_auth_service)],
) -> CustomerRegisterResponse:
    """Register a new customer account."""
    try:
        customer = service.register_customer(payload)
    except CustomerAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return CustomerRegisterResponse(customer=customer)


@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
)
def login_customer(
    payload: CustomerLoginRequest,
    service: Annotated[CustomerAuthService, Depends(get_auth_service)],
) -> TokenResponse:
    """Authenticate a customer and issue a JWT access token."""
    try:
        return service.authenticate_customer(payload)
    except InvalidCredentialsError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


@router.get(
    "/me",
    response_model=CustomerPublic,
    status_code=status.HTTP_200_OK,
)
def read_current_customer(
    current_customer: Annotated[CustomerPublic, Depends(get_current_customer)],
) -> CustomerPublic:
    """Return the currently authenticated customer profile."""
    return current_customer
