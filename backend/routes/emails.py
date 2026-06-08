from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime

from backend.database.connection import get_db
from backend.models import Email, Lead, Activity
from backend.schemas import EmailSendRequest, EmailResponse, MessageResponse
from backend.services.n8n_service import send_email_via_n8n
from backend.utils.supabase_auth import CurrentUser, get_current_user

router = APIRouter(prefix="/emails", tags=["Emails"])


def _to_response(email: Email) -> EmailResponse:
    resp = EmailResponse.model_validate(email)
    resp.lead_name = email.lead.name if email.lead else None
    return resp


@router.post("/send", response_model=EmailResponse, status_code=201)
async def send_email(
    data: EmailSendRequest,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    lead = db.query(Lead).filter(Lead.id == data.lead_id, Lead.user_id == user.id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    gmail_ids = {}
    if data.send:
        if not lead.email:
            raise HTTPException(status_code=400, detail="Lead has no email address")
        # Agent 3 — deliver via the n8n Email Sender before persisting anything,
        # so a delivery failure never leaves the email falsely marked "sent".
        gmail_ids = await send_email_via_n8n(
            to=lead.email,
            subject=data.subject,
            body=data.body or "",
            lead_id=str(lead.id),
            lead_name=lead.name,
        )

    email = Email(
        user_id=user.id,
        lead_id=lead.id,
        campaign_id=data.campaign_id,
        subject=data.subject,
        body=data.body,
        status="sent" if data.send else "draft",
        sent_at=datetime.utcnow() if data.send else None,
        # Thread id lets Agent 4 send follow-ups in the same Gmail conversation.
        gmail_message_id=gmail_ids.get("gmail_message_id"),
        gmail_thread_id=gmail_ids.get("gmail_thread_id"),
    )
    db.add(email)

    if data.send:
        # Sending an email implicitly moves a brand-new lead to "contacted".
        if lead.status == "new":
            lead.status = "contacted"
        db.add(Activity(lead_id=lead.id, activity_type="Email Sent", notes=data.subject))

    db.commit()
    db.refresh(email)
    return _to_response(email)


@router.get("/history", response_model=list[EmailResponse])
def email_history(
    lead_id: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    query = db.query(Email).filter(Email.user_id == user.id)
    if lead_id:
        query = query.filter(Email.lead_id == lead_id)
    if status and status != "all":
        query = query.filter(Email.status == status)
    emails = query.order_by(Email.created_at.desc()).limit(limit).all()
    return [_to_response(e) for e in emails]


@router.put("/{email_id}", response_model=EmailResponse)
async def update_email(
    email_id: str,
    data: EmailSendRequest,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """Edit a draft (subject/body) and optionally send it."""
    email = db.query(Email).filter(Email.id == email_id, Email.user_id == user.id).first()
    if not email:
        raise HTTPException(status_code=404, detail="Email not found")

    if data.send and email.status == "draft":
        if not email.lead or not email.lead.email:
            raise HTTPException(status_code=400, detail="Lead has no email address")
        # Agent 3 — deliver via the n8n Email Sender before mutating the draft,
        # so a delivery failure leaves the stored draft untouched.
        gmail_ids = await send_email_via_n8n(
            to=email.lead.email,
            subject=data.subject,
            body=data.body or "",
            lead_id=str(email.lead_id),
            lead_name=email.lead.name,
        )
        email.status = "sent"
        email.sent_at = datetime.utcnow()
        email.followup_sent = False
        email.gmail_message_id = gmail_ids.get("gmail_message_id")
        email.gmail_thread_id = gmail_ids.get("gmail_thread_id")
        if email.lead.status == "new":
            email.lead.status = "contacted"
        db.add(Activity(lead_id=email.lead_id, activity_type="Email Sent", notes=data.subject))

    email.subject = data.subject
    email.body = data.body

    db.commit()
    db.refresh(email)
    return _to_response(email)


@router.post("/{email_id}/reply", response_model=EmailResponse)
def mark_replied(
    email_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """Mark a sent email as replied (drives the Replies metric)."""
    email = db.query(Email).filter(Email.id == email_id, Email.user_id == user.id).first()
    if not email:
        raise HTTPException(status_code=404, detail="Email not found")
    email.status = "replied"
    db.add(Activity(lead_id=email.lead_id, activity_type="Reply Received", notes=email.subject))
    db.commit()
    db.refresh(email)
    return _to_response(email)
