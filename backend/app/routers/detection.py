from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.services.alert_service import generate_alerts

router = APIRouter(
    prefix="/api/detection",
    tags=["Detection"]
)


@router.post("/run")
def run_detection(db: Session = Depends(get_db)):
    result = generate_alerts(db)
    return result