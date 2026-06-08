"""SQLAlchemy models for the CRM (Supabase Postgres).

Users are owned by Supabase Auth (auth.users); we only store the Supabase user
id as `user_id` on the rows a user owns. No local users/auth tables.
"""
from sqlalchemy import Boolean, Column, Float, String, DateTime, Text, ForeignKey, Index, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from backend.database.connection import Base

# Allowed lead status values (Module 3 spec).
LEAD_STATUSES = ("new", "contacted", "qualified", "meeting_booked", "closed")
# Allowed email status values (Module 5 spec).
EMAIL_STATUSES = ("draft", "sent", "replied")
# Allowed campaign status values (Module 4 spec).
CAMPAIGN_STATUSES = ("draft", "active", "paused", "completed")

# Canonical activity types: analytics key -> display string stored in
# activities.activity_type. The stored values are human-readable because the
# lead timeline UI renders them verbatim; analytics endpoints expose the keys.
ACTIVITY_TYPES = {
    "lead_created": "Lead Created",
    "research_completed": "Lead Researched",
    "email_generated": "Email Generated",
    "email_sent": "Email Sent",
    "followup_sent": "Followup Sent",
    "reply_received": "Reply Received",
    "meeting_booked": "Meeting Booked",
    "opportunity_won": "Opportunity Won",
    "status_changed": "Status Changed",
}


def generate_uuid() -> str:
    return str(uuid.uuid4())


class Lead(Base):
    __tablename__ = "leads"

    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=True)
    company = Column(String, nullable=True)
    role = Column(String, nullable=True)
    linkedin = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    status = Column(String, nullable=False, default="new")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    activities = relationship(
        "Activity", back_populates="lead", cascade="all, delete-orphan"
    )
    emails = relationship(
        "Email", back_populates="lead", cascade="all, delete-orphan"
    )
    campaign_links = relationship(
        "CampaignLead", back_populates="lead", cascade="all, delete-orphan"
    )
    # One research insight per lead (re-running research overwrites it).
    insight = relationship(
        "LeadInsight",
        back_populates="lead",
        uselist=False,
        cascade="all, delete-orphan",
    )


class Activity(Base):
    __tablename__ = "activities"

    id = Column(String, primary_key=True, default=generate_uuid)
    lead_id = Column(String, ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True)
    activity_type = Column(String, nullable=False)  # e.g. Lead Created, Email Sent
    notes = Column(Text, nullable=True)
    # Structured context for analytics (e.g. {"subject": ..., "email_id": ...}).
    # Attribute is extra_data because `metadata` is reserved by SQLAlchemy.
    extra_data = Column("metadata", JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    lead = relationship("Lead", back_populates="activities")


class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String, nullable=False, default="draft")
    created_at = Column(DateTime, default=datetime.utcnow)

    lead_links = relationship(
        "CampaignLead", back_populates="campaign", cascade="all, delete-orphan"
    )


class CampaignLead(Base):
    """Join table — assigns leads to campaigns (many-to-many)."""
    __tablename__ = "campaign_leads"

    id = Column(String, primary_key=True, default=generate_uuid)
    campaign_id = Column(String, ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False, index=True)
    lead_id = Column(String, ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    campaign = relationship("Campaign", back_populates="lead_links")
    lead = relationship("Lead", back_populates="campaign_links")

    __table_args__ = (
        Index("uq_campaign_lead", "campaign_id", "lead_id", unique=True),
    )


class Email(Base):
    __tablename__ = "emails"

    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, nullable=False, index=True)
    lead_id = Column(String, ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True)
    campaign_id = Column(String, ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True, index=True)
    subject = Column(String, nullable=False)
    body = Column(Text, nullable=True)
    status = Column(String, nullable=False, default="draft")  # draft | sent | replied
    sent_at = Column(DateTime, nullable=True)
    # Set when Agent 4 (follow-up) has already chased this email.
    followup_sent = Column(Boolean, nullable=False, default=False, server_default="false")
    followup_sent_at = Column(DateTime, nullable=True)
    # Text of the AI follow-up (Agent 4 generates it in n8n; mark-sent stores
    # it here so the conversation view can render the full thread).
    followup_body = Column(Text, nullable=True)
    # The lead's reply, captured by Agent 5 when it detects one.
    reply_body = Column(Text, nullable=True)
    reply_from = Column(String, nullable=True)
    reply_received_at = Column(DateTime, nullable=True)
    # Optional LLM classification of the reply: positive | interested | negative
    reply_type = Column(String, nullable=True)
    reply_confidence = Column(Float, nullable=True)
    # Gmail ids returned by the n8n Email Sender (Agent 3) — the thread id lets
    # Agent 4 send follow-ups inside the same Gmail conversation.
    gmail_message_id = Column(String, nullable=True)
    gmail_thread_id = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    lead = relationship("Lead", back_populates="emails")


class LeadInsight(Base):
    """AI research insights for a lead, produced by the n8n Lead Research Agent.

    pain_points and sales_opportunities are stored as JSON arrays of strings
    (the JSON type maps to TEXT on SQLite and json on Postgres).
    """
    __tablename__ = "lead_insights"

    id = Column(String, primary_key=True, default=generate_uuid)
    lead_id = Column(
        String,
        ForeignKey("leads.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    industry = Column(String, nullable=True)
    company_summary = Column(Text, nullable=True)
    pain_points = Column(JSON, nullable=False, default=list)
    sales_opportunities = Column(JSON, nullable=False, default=list)
    recommended_pitch = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    lead = relationship("Lead", back_populates="insight")
