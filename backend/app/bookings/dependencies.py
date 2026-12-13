from typing import Annotated

from fastapi import Depends

from app.bookings.repository import BookingRepository, MongoBookingRepository
from app.bookings.service import BookingService
from app.database.mongo import get_database

_booking_indexes_initialized = False


def get_booking_repository() -> BookingRepository:
    """Provide a MongoDB-backed booking repository with indexes ensured."""
    global _booking_indexes_initialized
    repository = MongoBookingRepository(get_database())
    if not _booking_indexes_initialized:
        repository.ensure_indexes()
        _booking_indexes_initialized = True
    return repository


def get_booking_service(
    repository: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> BookingService:
    """Provide the ticket booking service."""
    return BookingService(repository)
