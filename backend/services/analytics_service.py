"""Analytics service — aggregates leads/emails/activities into PM metrics.

All queries are scoped to one user. Activities have no user_id column, so they
are scoped by joining through the owning lead. Event counts come from the
activities log; email delivery counts come from the emails table (the source
of truth for what was actually sent).

North-star metric: qualified meetings booked.
"""
import math
from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.models import Activity, Email, Lead

# Display strings stored in activities.activity_type (see models.ACTIVITY_TYPES).
_RESEARCHED = "Lead Researched"
_GENERATED = "Email Generated"
_FOLLOWUP = "Followup Sent"
_MEETING = "Meeting Booked"
_WON = "Opportunity Won"


def _rate(numerator: int, denominator: int) -> float:
    """Percentage, one decimal, safe against zero denominators."""
    if denominator <= 0:
        return 0.0
    return round((numerator / denominator) * 100, 1)


def _activity_events(db: Session, user_id: str, activity_type: str) -> int:
    """Total occurrences of an activity type across the user's leads."""
    return (
        db.query(func.count(Activity.id))
        .join(Lead, Lead.id == Activity.lead_id)
        .filter(Lead.user_id == user_id, Activity.activity_type == activity_type)
        .scalar()
    ) or 0


def _activity_leads(db: Session, user_id: str, activity_type: str) -> int:
    """Distinct leads that have at least one activity of the given type."""
    return (
        db.query(func.count(func.distinct(Activity.lead_id)))
        .join(Lead, Lead.id == Activity.lead_id)
        .filter(Lead.user_id == user_id, Activity.activity_type == activity_type)
        .scalar()
    ) or 0


def _milestone_leads(db: Session, user_id: str, activity_type: str, statuses: tuple[str, ...]) -> int:
    """Distinct leads that hit a milestone — via activity log OR current status.

    Status acts as a fallback for leads whose status was set before milestone
    activities were introduced, so historical data still counts.
    """
    # distinct() inside the branch: a lead with several milestone activities
    # must contribute one row, or the union count overstates the metric.
    via_activity = (
        db.query(Activity.lead_id.distinct())
        .join(Lead, Lead.id == Activity.lead_id)
        .filter(Lead.user_id == user_id, Activity.activity_type == activity_type)
    )
    via_status = db.query(Lead.id).filter(Lead.user_id == user_id, Lead.status.in_(statuses))
    return via_activity.union(via_status).count()


def _emails_sent(db: Session, user_id: str) -> int:
    """Delivered emails (a reply flips status to replied — still delivered)."""
    return (
        db.query(func.count(Email.id))
        .filter(Email.user_id == user_id, Email.status.in_(("sent", "replied")))
        .scalar()
    ) or 0


def _replies(db: Session, user_id: str) -> int:
    return (
        db.query(func.count(Email.id))
        .filter(Email.user_id == user_id, Email.status == "replied")
        .scalar()
    ) or 0


def get_summary(db: Session, user_id: str) -> dict:
    """Raw counts for the KPI cards."""
    return {
        "total_leads": db.query(func.count(Lead.id)).filter(Lead.user_id == user_id).scalar() or 0,
        "researched_leads": _activity_leads(db, user_id, _RESEARCHED),
        "emails_generated": _activity_events(db, user_id, _GENERATED),
        "emails_sent": _emails_sent(db, user_id),
        "followups_sent": _activity_events(db, user_id, _FOLLOWUP),
        "replies_received": _replies(db, user_id),
        "meetings_booked": _milestone_leads(db, user_id, _MEETING, ("meeting_booked", "closed")),
        "opportunities_won": _milestone_leads(db, user_id, _WON, ("closed",)),
    }


def get_funnel(db: Session, user_id: str) -> dict:
    """Distinct leads reaching each stage of the SDR funnel."""
    sent_leads = (
        db.query(func.count(func.distinct(Email.lead_id)))
        .filter(Email.user_id == user_id, Email.status.in_(("sent", "replied")))
        .scalar()
    ) or 0
    replied_leads = (
        db.query(func.count(func.distinct(Email.lead_id)))
        .filter(Email.user_id == user_id, Email.status == "replied")
        .scalar()
    ) or 0

    return {
        "leads": db.query(func.count(Lead.id)).filter(Lead.user_id == user_id).scalar() or 0,
        "researched": _activity_leads(db, user_id, _RESEARCHED),
        "generated": _activity_leads(db, user_id, _GENERATED),
        "sent": sent_leads,
        "followups": _activity_leads(db, user_id, _FOLLOWUP),
        "replied": replied_leads,
        "meetings": _milestone_leads(db, user_id, _MEETING, ("meeting_booked", "closed")),
        "won": _milestone_leads(db, user_id, _WON, ("closed",)),
    }


def get_performance(db: Session, user_id: str) -> dict:
    """AI agent effectiveness rates (percentages, division-by-zero safe)."""
    summary = get_summary(db, user_id)
    return {
        "email_acceptance_rate": _rate(summary["emails_sent"], summary["emails_generated"]),
        "research_completion_rate": _rate(summary["researched_leads"], summary["total_leads"]),
        "followup_automation_rate": _rate(summary["followups_sent"], summary["emails_sent"]),
        "reply_rate": _rate(summary["replies_received"], summary["emails_sent"]),
        "meeting_conversion_rate": _rate(summary["meetings_booked"], summary["replies_received"]),
    }


def get_replies_overview(db: Session, user_id: str, limit: int = 10) -> dict:
    """Reply sentiment breakdown + the latest replies (Analytics page)."""
    replied = (
        db.query(Email)
        .filter(Email.user_id == user_id, Email.status == "replied")
        .order_by(Email.reply_received_at.desc().nullslast(), Email.created_at.desc())
    )

    counts = {"positive": 0, "interested": 0, "negative": 0, "unclassified": 0}
    for (reply_type,) in replied.with_entities(Email.reply_type).all():
        key = (reply_type or "").strip().lower()
        counts[key if key in counts else "unclassified"] += 1

    items = [
        {
            "email_id": e.id,
            "lead_id": e.lead_id,
            "lead_name": e.lead.name if e.lead else None,
            "subject": e.subject,
            "reply_body": e.reply_body,
            "reply_from": e.reply_from,
            "reply_type": e.reply_type,
            "received_at": e.reply_received_at,
        }
        for e in replied.limit(limit).all()
    ]
    return {**counts, "items": items}


def list_activities(
    db: Session,
    user_id: str,
    lead_id: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    order: str = "desc",
) -> dict:
    """Paginated activity feed (newest first by default), user-scoped."""
    query = (
        db.query(Activity, Lead.name)
        .join(Lead, Lead.id == Activity.lead_id)
        .filter(Lead.user_id == user_id)
    )
    if lead_id:
        query = query.filter(Activity.lead_id == lead_id)

    total = query.count()
    sort_col = Activity.created_at.asc() if order == "asc" else Activity.created_at.desc()
    rows = query.order_by(sort_col).offset((page - 1) * limit).limit(limit).all()

    return {
        "data": [
            {
                "id": a.id,
                "lead_id": a.lead_id,
                "lead_name": lead_name,
                "activity_type": a.activity_type,
                "notes": a.notes,
                "metadata": a.extra_data,
                "created_at": a.created_at,
            }
            for a, lead_name in rows
        ],
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": math.ceil(total / limit) if total > 0 else 1,
    }
