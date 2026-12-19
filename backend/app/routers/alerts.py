from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.models.alert import Alert

router = APIRouter(
    prefix="/api/alerts",
    tags=["Alerts"]
)


@router.get("/")
def get_alerts(db: Session = Depends(get_db)):
    alerts = db.query(Alert).order_by(
        Alert.created_at.desc()
    ).all()

    return alerts


@router.patch("/{alert_id}/status")     #We use PATCH because we're modifying only one field of an existing database record rather than replacing the entire record.
def update_alert_status(
    alert_id: int,
    status: str,
    db: Session = Depends(get_db)
):
    allowed_statuses = ["new", "investigating", "resolved"]

    if status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid status. Use new, investigating, or resolved."
        )

    alert = db.query(Alert).filter(
        Alert.id == alert_id
    ).first()

    if not alert:
        raise HTTPException(
            status_code=404,
            detail="Alert not found"
        )

    alert.status = status

    db.commit()
    db.refresh(alert)

    return {
        "message": "Alert status updated successfully",
        "alert_id": alert.id,
        "new_status": alert.status
    }