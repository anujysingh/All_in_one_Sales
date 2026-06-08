from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import datetime


# ----------------------------- Leads -----------------------------
class LeadCreate(BaseModel):
    name: str
    email: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    linkedin: Optional[str] = None
    phone: Optional[str] = None
    status: str = "new"


class LeadUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    linkedin: Optional[str] = None
    phone: Optional[str] = None
    status: Optional[str] = None


class LeadResponse(BaseModel):
    id: str
    user_id: str
    name: str
    email: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    linkedin: Optional[str] = None
    phone: Optional[str] = None
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# --------------------------- Activities ---------------------------
class ActivityResponse(BaseModel):
    id: str
    lead_id: str
    activity_type: str
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ----------------------------- Emails -----------------------------
class EmailResponse(BaseModel):
    id: str
    user_id: str
    lead_id: str
    campaign_id: Optional[str] = None
    subject: str
    body: Optional[str] = None
    status: str
    sent_at: Optional[datetime] = None
    followup_sent: bool = False
    gmail_message_id: Optional[str] = None
    gmail_thread_id: Optional[str] = None
    created_at: datetime
    lead_name: Optional[str] = None

    class Config:
        from_attributes = True


# --------------------------- Lead Insights ------------------------
class LeadInsightResponse(BaseModel):
    id: str
    lead_id: str
    industry: Optional[str] = None
    company_summary: Optional[str] = None
    pain_points: List[str] = Field(default_factory=list)
    sales_opportunities: List[str] = Field(default_factory=list)
    recommended_pitch: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    # The lead_insights table uses native Postgres uuid columns, so SQLAlchemy
    # hands back UUID objects — coerce them to str to match the response type.
    @field_validator("id", "lead_id", mode="before")
    @classmethod
    def _coerce_uuid(cls, v):
        return str(v) if v is not None else v

    class Config:
        from_attributes = True


class LeadDetailResponse(LeadResponse):
    activities: List[ActivityResponse] = []
    emails: List[EmailResponse] = []
    insight: Optional[LeadInsightResponse] = None


# --------------------------- Campaigns ----------------------------
class CampaignCreate(BaseModel):
    name: str
    description: Optional[str] = None
    status: str = "draft"


class CampaignUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None


class CampaignResponse(BaseModel):
    id: str
    user_id: str
    name: str
    description: Optional[str] = None
    status: str
    leads_count: int = 0
    created_at: datetime

    class Config:
        from_attributes = True


class AssignLeadsRequest(BaseModel):
    lead_ids: List[str] = Field(default_factory=list)


# ----------------------------- Email send -------------------------
class EmailSendRequest(BaseModel):
    lead_id: str
    subject: str
    body: Optional[str] = None
    campaign_id: Optional[str] = None
    # If False the email is stored as a draft instead of being "sent".
    send: bool = True


# --------------------------- Analytics ----------------------------
class AnalyticsSummaryResponse(BaseModel):
    """Raw counts for the PM dashboard KPI cards."""
    total_leads: int = 0
    researched_leads: int = 0
    emails_generated: int = 0
    emails_sent: int = 0
    followups_sent: int = 0
    replies_received: int = 0
    meetings_booked: int = 0
    opportunities_won: int = 0


class FunnelResponse(BaseModel):
    """Distinct leads reaching each SDR funnel stage."""
    leads: int = 0
    researched: int = 0
    generated: int = 0
    sent: int = 0
    followups: int = 0
    replied: int = 0
    meetings: int = 0
    won: int = 0


class PerformanceResponse(BaseModel):
    """AI agent effectiveness rates as percentages (0-100)."""
    email_acceptance_rate: float = 0.0
    research_completion_rate: float = 0.0
    followup_automation_rate: float = 0.0
    reply_rate: float = 0.0
    meeting_conversion_rate: float = 0.0


class ActivityFeedItem(BaseModel):
    id: str
    lead_id: str
    lead_name: Optional[str] = None
    activity_type: str
    notes: Optional[str] = None
    metadata: Optional[dict] = None
    created_at: datetime


class ActivityFeedResponse(BaseModel):
    data: List[ActivityFeedItem] = Field(default_factory=list)
    total: int = 0
    page: int = 1
    limit: int = 20
    total_pages: int = 1


# --------------------------- Replies (Agent 5) --------------------
class TrackedThreadResponse(BaseModel):
    """A Gmail thread the AI SDR is actively watching for a reply."""
    lead_id: str
    draft_id: str
    gmail_thread_id: str
    lead_email: Optional[str] = None
    subject: Optional[str] = None


class ReplyProcessRequest(BaseModel):
    gmail_thread_id: str
    # Optional reply content/classification from the n8n Reply Watcher —
    # stored for the conversation view and reply-sentiment analytics.
    reply_body: Optional[str] = None
    reply_from: Optional[str] = None
    reply_type: Optional[str] = None        # positive | interested | negative
    confidence: Optional[float] = None


class ReplyProcessResponse(BaseModel):
    """status: success (reply recorded) | already_processed | ignored
    (thread doesn't belong to any CRM email — common, the n8n poller
    sees the whole inbox)."""
    status: str
    email_id: Optional[str] = None
    lead_id: Optional[str] = None


class LatestReplyItem(BaseModel):
    email_id: str
    lead_id: str
    lead_name: Optional[str] = None
    subject: Optional[str] = None
    reply_body: Optional[str] = None
    reply_from: Optional[str] = None
    reply_type: Optional[str] = None
    received_at: Optional[datetime] = None


class RepliesOverviewResponse(BaseModel):
    """Reply sentiment breakdown + latest replies for the Analytics page."""
    positive: int = 0
    interested: int = 0
    negative: int = 0
    unclassified: int = 0
    items: List[LatestReplyItem] = Field(default_factory=list)


# --------------------------- Follow-ups (Agent 4) -----------------
class FollowupPendingResponse(BaseModel):
    """A sent email that is due a follow-up, served to the n8n Follow-up Agent.

    Carries everything the workflow needs (lead contact + Gmail thread id) so
    n8n never has to query the database itself.
    """
    draft_id: str
    lead_id: str
    lead_name: Optional[str] = None
    lead_email: Optional[str] = None
    lead_company: Optional[str] = None
    lead_role: Optional[str] = None
    lead_status: Optional[str] = None
    subject: str
    body: Optional[str] = None
    gmail_message_id: Optional[str] = None
    gmail_thread_id: Optional[str] = None
    sent_at: Optional[datetime] = None
    # Research insight (Agent 1) so the follow-up generator can personalise
    # without a second, user-authenticated /leads call from n8n.
    insight: Optional[LeadInsightResponse] = None


class FollowupMarkSentRequest(BaseModel):
    draft_id: str
    # Optional: the follow-up text n8n generated, stored for the conversation view.
    followup_body: Optional[str] = None


class FollowupOverviewItem(BaseModel):
    """One row on the Follow-ups screen — the follow-up lifecycle of an email.

    state: scheduled (waiting out the delay) | due (eligible, Agent 4 will pick
    it up on the next run) | sent (follow-up delivered) | replied (lead
    answered, follow-up cancelled).
    """
    email_id: str
    lead_id: str
    lead_name: Optional[str] = None
    lead_email: Optional[str] = None
    lead_company: Optional[str] = None
    subject: str
    body: Optional[str] = None
    sent_at: Optional[datetime] = None
    due_at: Optional[datetime] = None
    followup_sent_at: Optional[datetime] = None
    followup_body: Optional[str] = None
    reply_body: Optional[str] = None
    reply_from: Optional[str] = None
    reply_received_at: Optional[datetime] = None
    reply_type: Optional[str] = None
    gmail_thread_id: Optional[str] = None
    state: str


class FollowupOverviewResponse(BaseModel):
    delay_minutes: int
    scheduled: int = 0
    due: int = 0
    sent: int = 0
    replied: int = 0
    items: List[FollowupOverviewItem] = Field(default_factory=list)


class EmailDraftResponse(BaseModel):
    """AI-generated email draft from the n8n Email Generator Agent (Agent 2).

    Not persisted — the UI shows the draft in the composer and the user saves
    or sends it via the existing /emails endpoints.
    """
    lead_id: str
    subject: str
    body: str


# --------------------------- Dashboard ----------------------------
class DashboardMetrics(BaseModel):
    total_leads: int = 0
    contacted_leads: int = 0
    qualified_leads: int = 0
    emails_sent: int = 0
    replies: int = 0


# --------------------------- Analytics ----------------------------
class StatusCount(BaseModel):
    status: str
    count: int


class AnalyticsResponse(BaseModel):
    lead_count: int = 0
    emails_sent: int = 0
    replies: int = 0
    conversion_rate: float = 0.0
    leads_by_status: List[StatusCount] = []


# ----------------------------- Generic ----------------------------
class MessageResponse(BaseModel):
    message: str


class PaginatedLeads(BaseModel):
    data: List[LeadResponse]
    total: int
    page: int
    limit: int
    total_pages: int
