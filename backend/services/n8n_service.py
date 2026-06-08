"""Client for the n8n Lead Research Agent (Agent 1).

The "Research Lead" button triggers an n8n webhook synchronously. The n8n
workflow does the web research + LLM summarisation and ends in a
"Respond to Webhook" node that returns the insight as JSON.

Expected JSON contract returned by n8n (configure your "Respond to Webhook"
node to produce exactly this shape):

    {
      "industry": "Technology",
      "company_summary": "Microsoft is a global technology leader...",
      "pain_points": ["AI Governance", "Cloud Cost Optimization", "Security"],
      "sales_opportunities": ["Workflow Automation", "AI Compliance"],
      "recommended_pitch": "Use AI automation to..."
    }

n8n sometimes wraps the response in a list (one item per execution) — we
unwrap that. List fields that arrive as a newline/comma string are split into
a list so the UI always receives arrays.
"""
import html
import logging
import re
from typing import Any

import httpx
from fastapi import HTTPException

from backend.config.settings import settings

logger = logging.getLogger(__name__)


def _as_list(value: Any) -> list[str]:
    """Normalise a pain-points / opportunities field into a list of strings."""
    if value is None:
        return []
    if isinstance(value, list):
        return [str(v).strip() for v in value if str(v).strip()]
    if isinstance(value, str):
        # Accept "a, b, c" or newline / bullet separated strings.
        raw = value.replace("•", "\n").replace(";", "\n")
        parts = [p.strip(" -\t") for chunk in raw.split("\n") for p in chunk.split(",")]
        return [p for p in parts if p]
    return [str(value).strip()]


def _normalise(payload: Any) -> dict:
    """Coerce whatever n8n returns into the 5-field insight contract."""
    # n8n "Respond to Webhook" often returns a list of items — take the first.
    if isinstance(payload, list):
        payload = payload[0] if payload else {}
    if not isinstance(payload, dict):
        raise HTTPException(
            status_code=502,
            detail="Lead research agent returned an unexpected response shape.",
        )
    # Some n8n setups nest the useful data under "json" or "output".
    data = payload.get("json") if isinstance(payload.get("json"), dict) else payload
    data = data.get("output") if isinstance(data.get("output"), dict) else data

    return {
        "industry": (data.get("industry") or None),
        "company_summary": (data.get("company_summary") or data.get("summary") or None),
        "pain_points": _as_list(data.get("pain_points")),
        "sales_opportunities": _as_list(
            data.get("sales_opportunities") or data.get("opportunities")
        ),
        "recommended_pitch": (
            data.get("recommended_pitch") or data.get("pitch") or None
        ),
    }


async def _post_webhook(url: str, body: dict, agent: str) -> Any:
    """POST to an n8n webhook and return the parsed JSON payload.

    Raises HTTPException on timeout or upstream failure so the caller surfaces
    a clean error to the UI instead of silently swallowing it.
    """
    headers = {"Content-Type": "application/json"}
    if settings.N8N_WEBHOOK_SECRET:
        headers["X-Webhook-Secret"] = settings.N8N_WEBHOOK_SECRET

    try:
        async with httpx.AsyncClient(timeout=settings.N8N_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, json=body, headers=headers)
            resp.raise_for_status()
    except httpx.TimeoutException as exc:
        raise HTTPException(
            status_code=504,
            detail=f"{agent} timed out. Try again in a moment.",
        ) from exc
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"{agent} failed (HTTP {exc.response.status_code}).",
        ) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not reach the {agent.lower()}.",
        ) from exc

    try:
        return resp.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"{agent} returned a non-JSON response.",
        ) from exc


async def research_lead(lead_id: str, name: str, company: str | None) -> dict:
    """Call the n8n Lead Research webhook and return normalised insight fields.

    Sends lead_id (which the n8n workflow keys off), plus name/company for
    convenience.
    """
    url = settings.N8N_RESEARCH_WEBHOOK_URL
    if not url:
        raise HTTPException(
            status_code=503,
            detail="Lead research is not configured (set N8N_RESEARCH_WEBHOOK_URL).",
        )

    body = {"lead_id": lead_id, "name": name, "company": company or ""}
    payload = await _post_webhook(url, body, "Lead research agent")
    return _normalise(payload)


def _text_to_html(value: str) -> str:
    """Convert a plain-text email body into simple, well-formed HTML.

    The n8n Gmail node sends in HTML mode, where raw newlines collapse into
    spaces — so paragraphs (blank-line separated) become <p> blocks and single
    newlines become <br>. Content is escaped first so user/LLM text can never
    inject markup.
    """
    paragraphs = [p.strip() for p in value.split("\n\n") if p.strip()]
    return "\n".join(
        "<p>{}</p>".format(html.escape(p).replace("\n", "<br>"))
        for p in paragraphs
    )


def _html_to_text(value: str) -> str:
    """Convert LLM-generated HTML email markup into plain text.

    Agent 2 sometimes returns the body as HTML (<p>, <br>) — the UI composer
    and the Gmail sender both work in plain text, so flatten it here at the
    contract boundary.
    """
    if "<" not in value:
        return value.strip()
    text = re.sub(r"<br\s*/?>", "\n", value, flags=re.IGNORECASE)
    text = re.sub(r"</p\s*>", "\n\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)  # strip any remaining tags
    text = html.unescape(text)
    text = re.sub(r"\n{3,}", "\n\n", text)  # collapse blank-line runs
    return text.strip()


def _normalise_email(payload: Any) -> dict:
    """Coerce whatever n8n returns into the {subject, body} draft contract."""
    if isinstance(payload, list):
        payload = payload[0] if payload else {}
    if not isinstance(payload, dict):
        raise HTTPException(
            status_code=502,
            detail="Email generator agent returned an unexpected response shape.",
        )
    data = payload.get("json") if isinstance(payload.get("json"), dict) else payload
    data = data.get("output") if isinstance(data.get("output"), dict) else data

    subject = data.get("subject") or data.get("email_subject")
    body = data.get("body") or data.get("email_body") or data.get("message")
    if not subject and not body:
        raise HTTPException(
            status_code=502,
            detail="Email generator agent returned no subject or body.",
        )
    if subject:
        subject = _html_to_text(subject)
    if body:
        body = _html_to_text(body)
    # Agent 2 returns the call-to-action as a separate field — fold it into
    # the body so the draft the user sees is the complete email, but skip it
    # when the model already wrote the CTA into the body (it usually does).
    cta = data.get("cta") or data.get("call_to_action")
    if cta:
        cta = _html_to_text(cta)
    if cta and cta not in (body or ""):
        body = f"{body}\n\n{cta}" if body else cta
    return {"subject": subject or "", "body": body or ""}


async def generate_email(lead: Any) -> dict:
    """Agent 2 — call the n8n Email Generator webhook and return a draft.

    Sends the lead plus any stored research insight so the workflow can write a
    personalised email without re-querying the database. Returns
    {"subject": str, "body": str}.
    """
    url = settings.N8N_EMAIL_WEBHOOK_URL
    if not url:
        raise HTTPException(
            status_code=503,
            detail="Email generation is not configured (set N8N_EMAIL_WEBHOOK_URL).",
        )

    insight = lead.insight
    body = {
        "lead_id": str(lead.id),
        "name": lead.name,
        "company": lead.company or "",
        "email": lead.email or "",
        "status": lead.status,
        "insight": {
            "industry": insight.industry if insight else None,
            "company_summary": insight.company_summary if insight else None,
            "pain_points": insight.pain_points if insight else [],
            "sales_opportunities": insight.sales_opportunities if insight else [],
            "recommended_pitch": insight.recommended_pitch if insight else None,
        },
    }
    payload = await _post_webhook(url, body, "Email generator agent")
    return _normalise_email(payload)


async def send_email_via_n8n(
    to: str, subject: str, body: str, lead_id: str, lead_name: str
) -> dict:
    """Agent 3 — call the n8n Email Sender webhook to deliver via Gmail SMTP.

    The workflow receives the full email (no DB lookups on the n8n side) and
    responds with the Gmail node output:

        {"status": "success", "id": "<gmail message id>", "threadId": "..."}

    Returns {"gmail_message_id": str | None, "gmail_thread_id": str | None} so
    the caller can persist the thread id (Agent 4 uses it to send follow-ups in
    the same Gmail conversation). Raises HTTPException on any failure so the
    caller never marks an undelivered email as sent.
    """
    url = settings.N8N_SEND_WEBHOOK_URL
    if not url:
        raise HTTPException(
            status_code=503,
            detail="Email sending is not configured (set N8N_SEND_WEBHOOK_URL).",
        )

    request_body = {
        "to": to,
        "subject": subject,
        "body": body,
        # Paragraph-formatted HTML for the Gmail node (HTML mode collapses the
        # raw newlines in `body` into spaces) — use {{ $json.body_html }} there.
        "body_html": _text_to_html(body),
        "lead_id": lead_id,
        "lead_name": lead_name,
    }
    payload = await _post_webhook(url, request_body, "Email sender agent")

    # Respond-to-Webhook sometimes wraps the response in a list — unwrap it.
    if isinstance(payload, list):
        if not payload:
            raise HTTPException(
                status_code=502,
                detail="Email sender agent returned an empty response.",
            )
        payload = payload[0]
    if not isinstance(payload, dict):
        raise HTTPException(
            status_code=502,
            detail="Email sender agent did not confirm delivery.",
        )
    # Accept {"status": "success"}, a legacy {"success": true}, or the Gmail
    # node's raw output ({"id": ..., "labelIds": ["SENT"]}) when the
    # Respond-to-Webhook node passes it through — a Gmail message id IS
    # delivery confirmation.
    confirmed = (
        payload.get("status") == "success"
        or bool(payload.get("success"))
        or bool(payload.get("id"))
    )
    if not confirmed:
        detail = payload.get("error") or "Email sender agent did not confirm delivery."
        raise HTTPException(status_code=502, detail=detail)

    message_id = payload.get("id")
    thread_id = payload.get("threadId") or payload.get("thread_id")
    if not message_id or not thread_id:
        # Delivery confirmed but the workflow didn't pass the Gmail ids
        # through — Agent 4 won't be able to reply in-thread for this email.
        logger.warning(
            "Email sender confirmed delivery for lead %s but returned no Gmail "
            "message/thread id; check the n8n Respond-to-Webhook node.",
            lead_id,
        )
    return {"gmail_message_id": message_id, "gmail_thread_id": thread_id}
