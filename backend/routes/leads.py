import logging
import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.models import Lead, Activity, LeadInsight, LEAD_STATUSES
from backend.schemas import (
    LeadCreate, LeadUpdate, LeadResponse, LeadDetailResponse,
    ActivityResponse, EmailResponse, MessageResponse, LeadInsightResponse,
    EmailDraftResponse,
)
from backend.services.n8n_service import research_lead, generate_email
from backend.utils.supabase_auth import CurrentUser, get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/leads", tags=["Leads"])

SORT_FIELDS = {
    "created_at": Lead.created_at,
    "name": Lead.name,
    "company": Lead.company,
    "status": Lead.status,
}


def _log_activity(
    db: Session,
    lead_id: str,
    activity_type: str,
    notes: Optional[str] = None,
    metadata: Optional[dict] = None,
) -> None:
    db.add(Activity(lead_id=lead_id, activity_type=activity_type, notes=notes, extra_data=metadata))


@router.get("", response_model=dict)
def list_leads(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status: Optional[str] = None,
    search: Optional[str] = None,
    sort: str = Query("created_at"),
    order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    query = db.query(Lead).filter(Lead.user_id == user.id)

    if status and status != "all":
        query = query.filter(Lead.status == status)
    if search:
        like = f"%{search}%"
        query = query.filter(
            Lead.name.ilike(like)
            | Lead.company.ilike(like)
            | Lead.email.ilike(like)
        )

    total = query.count()

    sort_col = SORT_FIELDS.get(sort, Lead.created_at)
    sort_col = sort_col.asc() if order == "asc" else sort_col.desc()
    leads = query.order_by(sort_col).offset((page - 1) * limit).limit(limit).all()

    return {
        "data": [LeadResponse.model_validate(l) for l in leads],
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": math.ceil(total / limit) if total > 0 else 1,
    }


@router.post("", response_model=LeadResponse, status_code=201)
def create_lead(
    data: LeadCreate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    if data.status not in LEAD_STATUSES:
        raise HTTPException(status_code=422, detail=f"Invalid status. Allowed: {', '.join(LEAD_STATUSES)}")

    lead = Lead(user_id=user.id, **data.model_dump())
    db.add(lead)
    db.flush()  # assign lead.id before logging the activity
    _log_activity(db, lead.id, "Lead Created", f"{lead.name} added to CRM")
    db.commit()
    db.refresh(lead)
    return LeadResponse.model_validate(lead)


@router.get("/{lead_id}", response_model=LeadDetailResponse)
def get_lead(
    lead_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.user_id == user.id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    activities = sorted(lead.activities, key=lambda a: a.created_at, reverse=True)
    emails = sorted(lead.emails, key=lambda e: e.created_at, reverse=True)

    detail = LeadDetailResponse.model_validate(lead)
    detail.activities = [ActivityResponse.model_validate(a) for a in activities]
    detail.emails = [EmailResponse.model_validate(e) for e in emails]
    detail.insight = (
        LeadInsightResponse.model_validate(lead.insight) if lead.insight else None
    )
    return detail


@router.post("/{lead_id}/research", response_model=LeadInsightResponse)
async def research_lead_endpoint(
    lead_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """Agent 1 — trigger the n8n Lead Research Agent and store the insight.

    Upserts the lead's single insight row, so re-running research overwrites the
    previous result.
    """
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.user_id == user.id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    fields = await research_lead(lead_id=lead.id, name=lead.name, company=lead.company)

    insight = lead.insight
    if insight is None:
        insight = LeadInsight(lead_id=lead.id)
        db.add(insight)
    for key, value in fields.items():
        setattr(insight, key, value)

    _log_activity(db, lead.id, "Lead Researched", "AI research insights generated")
    db.commit()
    db.refresh(insight)
    return LeadInsightResponse.model_validate(insight)


@router.post("/{lead_id}/generate-email", response_model=EmailDraftResponse)
async def generate_email_endpoint(
    lead_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """Agent 2 — trigger the n8n Email Generator and return a draft.

    The draft itself is not persisted (the UI shows it in the composer and the
    user saves or sends it via the /emails endpoints), but an "Email Generated"
    activity is recorded — best-effort — so analytics can measure the
    acceptance rate (emails sent / emails generated).
    """
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.user_id == user.id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    draft = await generate_email(lead)
    # Best-effort analytics write: the user must still get their draft (an n8n
    # call already succeeded and cost money) even if this commit fails.
    try:
        _log_activity(
            db, lead.id, "Email Generated",
            notes=draft.get("subject"),
            metadata={"subject": draft.get("subject")},
        )
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        logger.warning("Failed to record Email Generated activity for lead %s", lead_id)
    return EmailDraftResponse(lead_id=lead.id, **draft)


@router.put("/{lead_id}", response_model=LeadResponse)
def update_lead(
    lead_id: str,
    data: LeadUpdate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.user_id == user.id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    updates = data.model_dump(exclude_unset=True)
    if "status" in updates and updates["status"] not in LEAD_STATUSES:
        raise HTTPException(status_code=422, detail=f"Invalid status. Allowed: {', '.join(LEAD_STATUSES)}")

    prev_status = lead.status
    for key, value in updates.items():
        setattr(lead, key, value)

    if "status" in updates and updates["status"] != prev_status:
        # Milestone statuses get their own activity type so the analytics
        # funnel (meetings booked / opportunities won) can count them.
        milestone = {"meeting_booked": "Meeting Booked", "closed": "Opportunity Won"}
        _log_activity(
            db, lead.id,
            milestone.get(lead.status, "Status Changed"),
            f"{prev_status} → {lead.status}",
            metadata={"from": prev_status, "to": lead.status},
        )

    db.commit()
    db.refresh(lead)
    return LeadResponse.model_validate(lead)


@router.delete("/{lead_id}", response_model=MessageResponse)
def delete_lead(
    lead_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.user_id == user.id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    db.delete(lead)
    db.commit()
    return MessageResponse(message="Lead deleted")
