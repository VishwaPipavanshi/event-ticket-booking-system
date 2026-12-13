from datetime import datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.authentication.admin_dependencies import (
    get_current_admin,
    get_current_authenticated_actor,
)
from app.authentication.admin_schemas import AdminPublic
from app.authentication.schemas import CustomerPublic
from app.events.dependencies import get_event_service
from app.events.schemas import (
    AddSeatsRequest,
    EventCreateRequest,
    EventDeleteResponse,
    EventListResponse,
    EventResponse,
    EventUpdateRequest,
)
from app.events.service import (
    EventCodeAlreadyExistsError,
    EventNotFoundError,
    EventSeatConflictError,
    EventService,
    InvalidSearchRangeError,
)

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_event(
    payload: EventCreateRequest,
    current_admin: Annotated[AdminPublic, Depends(get_current_admin)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    """Create a new upcoming event (Admin only)."""
    try:
        event = service.create_event(payload, created_by=current_admin.id)
    except EventCodeAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return EventResponse(event=event)


@router.get(
    "",
    response_model=EventListResponse,
    status_code=status.HTTP_200_OK,
)
def list_upcoming_events(
    _actor: Annotated[
        CustomerPublic | AdminPublic,
        Depends(get_current_authenticated_actor),
    ],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventListResponse:
    """List all upcoming non-deleted events (Authenticated users)."""
    return EventListResponse(events=service.list_upcoming_events())


# Register /search before /{event_id} so FastAPI never treats "search" as an ID.
@router.get(
    "/search",
    response_model=EventListResponse,
    status_code=status.HTTP_200_OK,
)
def search_events(
    _actor: Annotated[
        CustomerPublic | AdminPublic,
        Depends(get_current_authenticated_actor),
    ],
    service: Annotated[EventService, Depends(get_event_service)],
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    min_price: Annotated[Decimal | None, Query(ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(ge=0)] = None,
) -> EventListResponse:
    """Search and filter upcoming events."""
    try:
        events = service.search_events(
            name=name,
            venue=venue,
            category=category,
            start_date=start_date,
            end_date=end_date,
            min_price=min_price,
            max_price=max_price,
        )
    except InvalidSearchRangeError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    return EventListResponse(events=events)


@router.get(
    "/{event_id}",
    response_model=EventResponse,
    status_code=status.HTTP_200_OK,
)
def get_event_details(
    event_id: str,
    _actor: Annotated[
        CustomerPublic | AdminPublic,
        Depends(get_current_authenticated_actor),
    ],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    """Return details for a single non-deleted event."""
    try:
        return EventResponse(event=service.get_event(event_id))
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.put(
    "/{event_id}",
    response_model=EventResponse,
    status_code=status.HTTP_200_OK,
)
def update_event(
    event_id: str,
    payload: EventUpdateRequest,
    _current_admin: Annotated[AdminPublic, Depends(get_current_admin)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    """Update an existing event's details (Admin only)."""
    try:
        return EventResponse(event=service.update_event(event_id, payload))
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except (EventCodeAlreadyExistsError, EventSeatConflictError) as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.delete(
    "/{event_id}",
    response_model=EventDeleteResponse,
    status_code=status.HTTP_200_OK,
)
def delete_event(
    event_id: str,
    _current_admin: Annotated[AdminPublic, Depends(get_current_admin)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventDeleteResponse:
    """Soft-delete an event (Admin only)."""
    try:
        deleted = service.delete_event(event_id)
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    return EventDeleteResponse(
        message="Event deleted successfully",
        event=deleted,
    )


@router.post(
    "/{event_id}/add-seats",
    response_model=EventResponse,
    status_code=status.HTTP_200_OK,
)
def add_event_seats(
    event_id: str,
    payload: AddSeatsRequest,
    _current_admin: Annotated[AdminPublic, Depends(get_current_admin)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    """Add seats to an existing non-deleted event (Admin only)."""
    try:
        return EventResponse(event=service.add_seats(event_id, payload))
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
