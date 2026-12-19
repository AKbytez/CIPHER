from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.dependencies import get_db
from app.models.security_event import SecurityEvent

router = APIRouter(
    prefix="/api/dashboard",
    tags=["Dashboard"]
)


@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):

    total_events = db.query(func.count(SecurityEvent.id)).scalar() or 0

    critical_threats = db.query(func.count(SecurityEvent.id)).filter(
        SecurityEvent.severity == "critical"
    ).scalar() or 0

    high_risk_events = db.query(func.count(SecurityEvent.id)).filter(
        SecurityEvent.severity == "high"
    ).scalar() or 0

    medium_risk_events = db.query(func.count(SecurityEvent.id)).filter(
        SecurityEvent.severity == "medium"
    ).scalar() or 0

    return {
        "total_events": total_events,
        "critical_threats": critical_threats,
        "high_risk_events": high_risk_events,
        "medium_risk_events": medium_risk_events
    }