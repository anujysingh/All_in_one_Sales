"""Agent 4 — Follow-up endpoints, called by the n8n Follow-up Agent.

Flow (n8n side):

    Schedule Trigger
      -> GET  /api/v1/followups/pending      (this file)
      -> generate follow-up text (LLM)
      -> send via Gmail node (reply in gmail_thread_id)
      -> POST /api/v1/followups/mark-sent    (this file)

These are machine-to-machine endpoints — n8n authenticates with the shared
X-Webhook-Secret header (the same secret the backend sends on outbound n8n
calls), not a Supabase user token.
"""
import hmac
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from backend.config.settings import settings
from backend.database.connection import get_db
from backend.models import Activity, Email
from backend.services.n8n_service import _html_to_text
from backend.schemas import (
    FollowupMarkSentRequest,
    FollowupOverviewItem,
    FollowupOverviewResponse,
    FollowupPendingResponse,
    LeadInsightResponse,
    MessageResponse,
)
from backend.utils.supabase_auth import CurrentUser, get_current_user

router = APIRouter(prefix="/followups", tags=["Follow-ups (Agent 4)"])


def verify_webhook_secret(
    x_webhook_secret: str | None = Header(default=None),
) -> None:
    """Require the shared n8n secret on every Agent 4 endpoint.

    Refuses to serve at all when no secret is configured, so the endpoints are
    never accidentally left open.
    """
    if not settings.N8N_WEBHOOK_SECRET:
        raise HTTPException(
            status_code=503,
            detail="Follow-ups are not configured (set N8N_WEBHOOK_SECRET).",
        )
    if not x_webhook_secret or not hmac.compare_digest(
        x_webhook_secret, settings.N8N_WEBHOOK_SECRET
    ):
        raise HTTPException(status_code=401, detail="Invalid webhook secret.")


@router.get(
    "/pending",
    response_model=list[FollowupPendingResponse],
    dependencies=[Depends(verify_webhook_secret)],
)
def pending_followups(db: Session = Depends(get_db)):
    """Sent emails that have gone unanswered past the follow-up delay.

    status = 'sent' (a reply flips it to 'replied', which excludes it here),
    followup_sent = false, and sent_at older than FOLLOWUP_DELAY_MINUTES.
    """
    cutoff = datetime.utcnow() - timedelta(minutes=settings.FOLLOWUP_DELAY_MINUTES)
    emails = (
        db.query(Email)
        .filter(
            Email.status == "sent",
            Email.followup_sent.is_(False),
            Email.sent_at <= cutoff,
        )
        .order_by(Email.sent_at.asc())
        .all()
    )
    return [
        FollowupPendingResponse(
            draft_id=e.id,
            lead_id=e.lead_id,
            lead_name=e.lead.name if e.lead else None,
            lead_email=e.lead.email if e.lead else None,
            lead_company=e.lead.company if e.lead else None,
            lead_role=e.lead.role if e.lead else None,
            lead_status=e.lead.status if e.lead else None,
            subject=e.subject,
            body=e.body,
            gmail_message_id=e.gmail_message_id,
            gmail_thread_id=e.gmail_thread_id,
            sent_at=e.sent_at,
            insight=(
                LeadInsightResponse.model_validate(e.lead.insight)
                if e.lead and e.lead.insight
                else None
            ),
        )
        for e in emails
    ]


@router.get("/overview", response_model=FollowupOverviewResponse)
def followup_overview(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    """The Follow-ups screen — every sent email's follow-up lifecycle.

    User-facing (Supabase auth), unlike the webhook-secret endpoints above
    which exist for the n8n Follow-up Agent.
    """
    delay = timedelta(minutes=settings.FOLLOWUP_DELAY_MINUTES)
    now = datetime.utcnow()
    emails = (
        db.query(Email)
        .filter(Email.user_id == user.id, Email.status.in_(["sent", "replied"]))
        .order_by(Email.sent_at.desc())
        .all()
    )

    items = []
    for e in emails:
        due_at = (e.sent_at + delay) if e.sent_at else None
        # Replied wins over followup_sent: once the lead answers, the
        # conversation is theirs — even if a follow-up had gone out first.
        if e.status == "replied":
            state = "replied"
        elif e.followup_sent:
            state = "sent"
        elif due_at and now >= due_at:
            state = "due"
        else:
            state = "scheduled"
        items.append(
            FollowupOverviewItem(
                email_id=e.id,
                lead_id=e.lead_id,
                lead_name=e.lead.name if e.lead else None,
                lead_email=e.lead.email if e.lead else None,
                lead_company=e.lead.company if e.lead else None,
                subject=e.subject,
                body=e.body,
                sent_at=e.sent_at,
                due_at=due_at,
                followup_sent_at=e.followup_sent_at,
                followup_body=e.followup_body,
                reply_body=e.reply_body,
                reply_from=e.reply_from,
                reply_received_at=e.reply_received_at,
                reply_type=e.reply_type,
                gmail_thread_id=e.gmail_thread_id,
                state=state,
            )
        )

    counts = {s: sum(1 for i in items if i.state == s) for s in ("scheduled", "due", "sent", "replied")}
    return FollowupOverviewResponse(
        delay_minutes=settings.FOLLOWUP_DELAY_MINUTES,
        scheduled=counts["scheduled"],
        due=counts["due"],
        sent=counts["sent"],
        replied=counts["replied"],
        items=items,
    )


@router.post(
    "/mark-sent",
    response_model=MessageResponse,
    dependencies=[Depends(verify_webhook_secret)],
)
def mark_followup_sent(
    data: FollowupMarkSentRequest,
    db: Session = Depends(get_db),
):
    """Called by Agent 4 after the follow-up email is delivered."""
    email = db.query(Email).filter(Email.id == data.draft_id).first()
    if not email:
        raise HTTPException(status_code=404, detail="Email not found")
    if email.followup_sent:
        # Idempotent — a retried n8n execution must not duplicate the activity.
        return MessageResponse(message="Follow-up already marked as sent")

    email.followup_sent = True
    email.followup_sent_at = datetime.utcnow()
    if data.followup_body:
        # Stored so the conversation view can show what the AI actually wrote.
        # Agent 4's LLM returns HTML (<p>, <br>) — flatten to plain text, the
        # same contract the rest of the email pipeline uses.
        email.followup_body = _html_to_text(data.followup_body)
    db.add(
        Activity(
            lead_id=email.lead_id,
            activity_type="Followup Sent",
            notes=email.subject,
        )
    )
    db.commit()
    return MessageResponse(message="Follow-up marked as sent")
