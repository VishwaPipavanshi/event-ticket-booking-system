from fastapi import FastAPI

app = FastAPI(
    title="Event Ticket Booking System",
    description="Backend API for the Event Ticket Booking System",
    version="0.1.0",
)

@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
