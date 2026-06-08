from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.database.connection import get_db
from backend.models import Lead, Email, LEAD_STATUSES
from backend.schemas import (
    ActivityFeedResponse,
    AnalyticsResponse,
    AnalyticsSummaryResponse,
    FunnelResponse,
    PerformanceResponse,
    RepliesOverviewResponse,
    StatusCount,
)
from backend.services import analytics_service
from backend.utils.supabase_auth import CurrentUser, get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("", response_model=AnalyticsResponse)
def get_analytics(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    leads_q = db.query(Lead).filter(Lead.user_id == user.id)
    emails_q = db.query(Email).filter(Email.user_id == user.id)

    lead_count = leads_q.count()
    emails_sent = emails_q.filter(Email.status.in_(("sent", "replied"))).count()
    replies = emails_q.filter(Email.status == "replied").count()
    closed = leads_q.filter(Lead.status == "closed").count()

    conversion_rate = round((closed / lead_count) * 100, 1) if lead_count else 0.0

    rows = (
        db.query(Lead.status, func.count(Lead.id))
        .filter(Lead.user_id == user.id)
        .group_by(Lead.status)
        .all()
    )
    counts = {status: count for status, count in rows}
    # Always return every known status so charts render a stable axis.
    leads_by_status = [StatusCount(status=s, count=counts.get(s, 0)) for s in LEAD_STATUSES]

    return AnalyticsResponse(
        lead_count=lead_count,
        emails_sent=emails_sent,
        replies=replies,
        conversion_rate=conversion_rate,
        leads_by_status=leads_by_status,
    )


@router.get("/summary", response_model=AnalyticsSummaryResponse)
def analytics_summary(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """Raw counts for the PM dashboard KPI cards."""
    return AnalyticsSummaryResponse(**analytics_service.get_summary(db, user.id))


@router.get("/funnel", response_model=FunnelResponse)
def analytics_funnel(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """SDR funnel — distinct leads reaching each stage, top to bottom."""
    return FunnelResponse(**analytics_service.get_funnel(db, user.id))


@router.get("/performance", response_model=PerformanceResponse)
def analytics_performance(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """AI agent effectiveness rates (percentages, division-by-zero safe).

    email_acceptance_rate     = emails_sent / emails_generated
    research_completion_rate  = researched_leads / total_leads
    followup_automation_rate  = followups_sent / emails_sent
    reply_rate                = replies_received / emails_sent
    meeting_conversion_rate   = meetings_booked / replies_received
    """
    return PerformanceResponse(**analytics_service.get_performance(db, user.id))


@router.get("/replies", response_model=RepliesOverviewResponse)
def analytics_replies(
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """Reply sentiment breakdown (positive/interested/negative) + latest replies."""
    return RepliesOverviewResponse(**analytics_service.get_replies_overview(db, user.id, limit))


@router.get("/activities", response_model=ActivityFeedResponse)
def analytics_activities(
    lead_id: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """Paginated activity feed (newest first), optionally filtered by lead."""
    return ActivityFeedResponse(
        **analytics_service.list_activities(db, user.id, lead_id, page, limit, order)
    )
