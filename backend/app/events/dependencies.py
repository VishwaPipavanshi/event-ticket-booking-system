from typing import Annotated

from fastapi import Depends

from app.database.mongo import get_database
from app.events.repository import EventRepository, MongoEventRepository
from app.events.service import EventService

_event_indexes_initialized = False


def get_event_repository() -> EventRepository:
    """Provide a MongoDB-backed event repository with unique indexes ensured."""
    global _event_indexes_initialized
    repository = MongoEventRepository(get_database()["events"])
    if not _event_indexes_initialized:
        repository.ensure_indexes()
        _event_indexes_initialized = True
    return repository


def get_event_service(
    repository: Annotated[EventRepository, Depends(get_event_repository)],
) -> EventService:
    """Provide the event management service."""
    return EventService(repository)
