from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from backend.database.connection import get_db
from backend.models import Activity
from backend.schemas import ActivityResponse

router = APIRouter(prefix="/activities", tags=["Activities"])

@router.get("", response_model=List[ActivityResponse])
def list_activities(db: Session = Depends(get_db)):
    activities = db.query(Activity).order_by(Activity.created_at.desc()).all()
    return activities
