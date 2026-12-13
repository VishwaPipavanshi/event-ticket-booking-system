import logging
import os

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.authentication.admin_router import router as admin_auth_router
from app.authentication.router import router as auth_router
from app.bookings.router import router as bookings_router
from app.database.env import load_project_env
from app.events.router import router as events_router

load_project_env()

logger = logging.getLogger(__name__)


def get_cors_origins() -> list[str]:
    """Parse allowed CORS origins from FRONTEND_URL."""
    raw = os.getenv("FRONTEND_URL", "http://localhost:5173")
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:5173"]


app = FastAPI(
    title="Event Ticket Booking System",
    description="Backend API for the Event Ticket Booking System",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(admin_auth_router)
app.include_router(events_router)
app.include_router(bookings_router)


@app.exception_handler(Exception)
def unhandled_exception_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    """Return a safe 500 error without exposing internal exception details."""
    logger.exception("Unhandled error while processing %s", request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error"},
    )


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
