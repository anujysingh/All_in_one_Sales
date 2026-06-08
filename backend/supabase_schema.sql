-- =============================================================
--  Reference schema for the CRM (Module 3/4/5 spec).
--  The FastAPI backend auto-creates these tables on startup via
--  SQLAlchemy create_all(), so running this by hand is OPTIONAL.
--  Provided for documentation / manual setup in the Supabase SQL editor.
-- =============================================================

create table if not exists leads (
    id          text primary key,
    user_id     text not null,
    name        text not null,
    email       text,
    company     text,
    role        text,
    linkedin    text,
    phone       text,
    status      text not null default 'new'
                check (status in ('new','contacted','qualified','meeting_booked','closed')),
    created_at  timestamptz default now(),
    updated_at  timestamptz default now()
);
create index if not exists idx_leads_user on leads(user_id);

create table if not exists activities (
    id            text primary key,
    lead_id       text not null references leads(id) on delete cascade,
    activity_type text not null,          -- Lead Created | Lead Researched | Email Generated | Email Sent
                                          -- | Followup Sent | Reply Received | Meeting Booked
                                          -- | Opportunity Won | Status Changed
    notes         text,
    metadata      jsonb,                  -- structured context for analytics
    created_at    timestamptz default now()
);
create index if not exists idx_activities_lead on activities(lead_id);
create index if not exists idx_activities_type on activities(activity_type);

create table if not exists campaigns (
    id          text primary key,
    user_id     text not null,
    name        text not null,
    description text,
    status      text not null default 'draft'
                check (status in ('draft','active','paused','completed')),
    created_at  timestamptz default now()
);
create index if not exists idx_campaigns_user on campaigns(user_id);

create table if not exists campaign_leads (
    id          text primary key,
    campaign_id text not null references campaigns(id) on delete cascade,
    lead_id     text not null references leads(id) on delete cascade,
    created_at  timestamptz default now(),
    unique (campaign_id, lead_id)
);

create table if not exists emails (
    id               text primary key,
    user_id          text not null,
    lead_id          text not null references leads(id) on delete cascade,
    campaign_id      text references campaigns(id) on delete set null,
    subject          text not null,
    body             text,
    status           text not null default 'draft'
                     check (status in ('draft','sent','replied')),
    sent_at          timestamptz,
    -- Set when Agent 4 (follow-up) has already chased this email.
    followup_sent    boolean not null default false,
    followup_sent_at timestamptz,
    followup_body    text,                -- AI follow-up text (Agent 4, for the conversation view)
    -- Lead's reply, captured by Agent 5
    reply_body        text,
    reply_from        text,
    reply_received_at timestamptz,
    reply_type        text,               -- positive | interested | negative (LLM classified)
    reply_confidence  double precision,
    -- Gmail ids returned by the n8n Email Sender (Agent 3); the thread id
    -- lets Agent 4 send follow-ups in the same Gmail conversation.
    gmail_message_id text,
    gmail_thread_id  text,
    created_at       timestamptz default now()
);
create index if not exists idx_emails_user on emails(user_id);
create index if not exists idx_emails_lead on emails(lead_id);
