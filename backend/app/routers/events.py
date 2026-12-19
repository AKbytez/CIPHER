# Code	Purpose
# APIRouter()	Creates a separate router for security-event endpoints.
# prefix="/api/events"	Gives the endpoint its URL prefix.
# Depends(get_db)	Requests a database session from our dependency.
# db.query(SecurityEvent)	Queries the existing PostgreSQL table.
# order_by()	Sorts records by ID, newest first.
# .all()	Retrieves all matching records.

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.models.security_event import SecurityEvent


router = APIRouter(
    prefix="/api/events",
    tags=["Security Events"]
)


@router.get("/")
def get_security_events(db: Session = Depends(get_db)):

    events = (
        db.query(SecurityEvent)
        .order_by(SecurityEvent.id.desc())
        .all()
    )

    return events