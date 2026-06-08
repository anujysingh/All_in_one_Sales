from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.models import Lead, Email
from backend.schemas import DashboardMetrics
from backend.utils.supabase_auth import CurrentUser, get_current_user

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

# Statuses that count as "contacted or further along the pipeline".
CONTACTED_STATUSES = ("contacted", "qualified", "meeting_booked", "closed")


@router.get("", response_model=DashboardMetrics)
def get_dashboard(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    leads_q = db.query(Lead).filter(Lead.user_id == user.id)
    emails_q = db.query(Email).filter(Email.user_id == user.id)

    return DashboardMetrics(
        total_leads=leads_q.count(),
        contacted_leads=leads_q.filter(Lead.status.in_(CONTACTED_STATUSES)).count(),
        qualified_leads=leads_q.filter(Lead.status == "qualified").count(),
        emails_sent=emails_q.filter(Email.status.in_(("sent", "replied"))).count(),
        replies=emails_q.filter(Email.status == "replied").count(),
    )
