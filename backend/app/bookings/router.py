from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status

from app.authentication.dependencies import get_current_customer
from app.authentication.schemas import CustomerPublic
from app.bookings.dependencies import get_booking_service
from app.bookings.schemas import (
    BookingListResponse,
    BookingResponse,
    BookTicketsRequest,
)
from app.bookings.service import (
    BookingConflictError,
    BookingEventNotFoundError,
    BookingForbiddenError,
    BookingNotFoundError,
    BookingService,
    InvalidIdempotencyKeyError,
)

router = APIRouter(prefix="/api", tags=["Bookings"])


@router.post(
    "/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event_tickets(
    event_id: str,
    payload: BookTicketsRequest,
    response: Response,
    current_customer: Annotated[CustomerPublic, Depends(get_current_customer)],
    service: Annotated[BookingService, Depends(get_booking_service)],
    idempotency_key: Annotated[
        str | None,
        Header(alias="Idempotency-Key"),
    ] = None,
) -> BookingResponse:
    """Book tickets atomically for an upcoming event (Customer only)."""
    try:
        booking, created = service.book_tickets(
            event_id,
            customer_id=current_customer.id,
            tickets=payload.tickets,
            idempotency_key=idempotency_key,
        )
    except InvalidIdempotencyKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    except BookingEventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except BookingConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    if not created:
        response.status_code = status.HTTP_200_OK
    return BookingResponse(booking=booking)


@router.get(
    "/bookings/me",
    response_model=BookingListResponse,
    status_code=status.HTTP_200_OK,
)
def list_my_bookings(
    current_customer: Annotated[CustomerPublic, Depends(get_current_customer)],
    service: Annotated[BookingService, Depends(get_booking_service)],
) -> BookingListResponse:
    """Return bookings belonging to the currently logged-in customer."""
    return BookingListResponse(
        bookings=service.list_my_bookings(current_customer.id),
    )


@router.post(
    "/bookings/{booking_id}/cancel",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
)
def cancel_booking(
    booking_id: str,
    current_customer: Annotated[CustomerPublic, Depends(get_current_customer)],
    service: Annotated[BookingService, Depends(get_booking_service)],
) -> BookingResponse:
    """Cancel an eligible booking and restore seats (Booking owner only)."""
    try:
        booking = service.cancel_booking(
            booking_id,
            customer_id=current_customer.id,
        )
    except BookingNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except BookingForbiddenError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(exc),
        ) from exc
    except BookingConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return BookingResponse(booking=booking)
