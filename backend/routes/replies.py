"""Agent 5 — Reply detection endpoint, called by the n8n Reply Watcher.

Flow (n8n side):

    Schedule Trigger (every 5 min)
      -> Gmail: get recent inbox messages
      -> filter to replies (threads we started)
      -> POST /api/v1/replies/process {gmail_thread_id}   (this file)

Marking the email replied is the single switch that does everything:
the Replies metric counts email.status == "replied", and Agent 4's pending
queue excludes it — so future follow-ups stop automatically.

Machine-to-machine endpoint: authenticated with the shared X-Webhook-Secret
header (same as the Agent 4 endpoints), not a Supabase user token.
"""
import logging
import re
from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.models import Activity, Email
from backend.routes.followups import verify_webhook_secret
from backend.schemas import (
    ReplyProcessRequest,
    ReplyProcessResponse,
    TrackedThreadResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/replies", tags=["Replies (Agent 5)"])

# Gmail reply bodies carry the quoted original below the new text, e.g.
# "Ok, let's connect. On Sun, Jun 7, 2026 at 5:02 PM John <j@x.com> wrote: ..."
# Cut at the quote marker so we store only what the lead actually wrote.
_QUOTE_MARKER = re.compile(
    r"\s*On (?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),? \w{3,9} \d{1,2}, \d{4}.*",
    re.DOTALL,
)


def _clean_reply_text(text: str) -> str:
    return _QUOTE_MARKER.sub("", text).strip()


@router.get(
    "/pending",
    response_model=list[TrackedThreadResponse],
    dependencies=[Depends(verify_webhook_secret)],
)
def tracked_threads(db: Session = Depends(get_db)):
    """Gmail threads the AI SDR is actively watching for a reply.

    A thread is tracked while its email is still "sent" (a reply flips it to
    "replied", which stops tracking) and a gmail_thread_id was captured at
    send time. Lets the n8n Reply Watcher check only relevant threads instead
    of scanning the whole inbox.
    """
    emails = (
        db.query(Email)
        .filter(Email.status == "sent", Email.gmail_thread_id.isnot(None))
        .order_by(Email.sent_at.desc())
        .all()
    )
    return [
        TrackedThreadResponse(
            lead_id=e.lead_id,
            draft_id=e.id,
            gmail_thread_id=e.gmail_thread_id,
            lead_email=e.lead.email if e.lead else None,
            subject=e.subject,
        )
        for e in emails
    ]


@router.post(
    "/process",
    response_model=ReplyProcessResponse,
    dependencies=[Depends(verify_webhook_secret)],
)
def process_reply(
    data: ReplyProcessRequest,
    db: Session = Depends(get_db),
):
    """Record a Gmail reply against the email that started the thread.

    Idempotent: reprocessing the same thread (the poller overlaps windows)
    never double-counts the reply or duplicates the activity.
    """
    email = (
        db.query(Email)
        .filter(Email.gmail_thread_id == data.gmail_thread_id)
        .first()
    )
    if not email:
        # Not an error — the poller sees the whole inbox, and most threads
        # won't belong to a CRM-sent email.
        return ReplyProcessResponse(status="ignored")

    def _store_reply_content() -> None:
        """Persist reply text/classification (never overwrite existing content)."""
        if data.reply_body and not email.reply_body:
            email.reply_body = _clean_reply_text(data.reply_body)
        if data.reply_from and not email.reply_from:
            email.reply_from = data.reply_from
        if data.reply_type and not email.reply_type:
            email.reply_type = data.reply_type.strip().lower()
            email.reply_confidence = data.confidence
        # Backfill path: emails marked replied before timestamps existed.
        if not email.reply_received_at:
            email.reply_received_at = datetime.utcnow()

    if email.status == "replied":
        # Idempotent — but backfill content if an earlier call lacked it
        # (e.g. the workflow was upgraded to send reply_body later).
        _store_reply_content()
        db.commit()
        return ReplyProcessResponse(
            status="already_processed", email_id=email.id, lead_id=email.lead_id
        )

    email.status = "replied"
    email.reply_received_at = datetime.utcnow()
    _store_reply_content()
    db.add(
        Activity(
            lead_id=email.lead_id,
            activity_type="Reply Received",
            notes=email.subject,
            extra_data={
                "gmail_thread_id": data.gmail_thread_id,
                "source": "agent5",
                "reply_type": email.reply_type,
            },
        )
    )
    db.commit()
    logger.info("Reply recorded for email %s (thread %s)", email.id, data.gmail_thread_id)
    return ReplyProcessResponse(status="success", email_id=email.id, lead_id=email.lead_id)
