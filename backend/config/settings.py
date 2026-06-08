from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    APP_NAME: str = "AllinOneSales CRM API"
    VERSION: str = "1.0.0"
    DEBUG: bool = True

    # Database — Supabase Postgres connection string.
    # Example: postgresql+psycopg2://postgres:<password>@db.<ref>.supabase.co:5432/postgres
    # Falls back to local SQLite so the app still boots without Supabase configured.
    DATABASE_URL: str = "sqlite:///./allinonesales.db"

    # Supabase — used to verify access tokens issued by Supabase Auth.
    SUPABASE_URL: Optional[str] = None
    # The project's JWT secret (Dashboard → Project Settings → API → JWT Settings).
    SUPABASE_JWT_SECRET: Optional[str] = None
    SUPABASE_JWT_AUDIENCE: str = "authenticated"

    # CORS — comma-separated list of allowed origins for the SPA.
    CORS_ORIGINS: str = "http://localhost:5173"

    # n8n — Lead Research Agent (Agent 1). The "Research Lead" button calls this
    # webhook synchronously; the workflow must end in a "Respond to Webhook" node
    # that returns the insight JSON. Optional shared secret is sent as a header.
    N8N_RESEARCH_WEBHOOK_URL: Optional[str] = None
    # n8n — Email Generator Agent (Agent 2). The "Generate Email" button calls
    # this webhook; the workflow must respond with {"subject": ..., "body": ...}.
    N8N_EMAIL_WEBHOOK_URL: Optional[str] = None
    # n8n — Email Sender Agent (Agent 3). The "Send" button calls this webhook
    # with {to, subject, body}; the workflow sends via Gmail SMTP and must
    # respond with {"success": true}.
    N8N_SEND_WEBHOOK_URL: Optional[str] = None
    N8N_WEBHOOK_SECRET: Optional[str] = None
    # Agent calls can take a while (web search + LLM); allow a generous timeout.
    N8N_TIMEOUT_SECONDS: float = 90.0
    # Agent 4 — a sent email becomes eligible for a follow-up after this many
    # minutes without a reply. 5 minutes is the testing value; raise it for
    # production cadence (e.g. 3 days = 4320).
    FOLLOWUP_DELAY_MINUTES: int = 5

    class Config:
        env_file = ".env"
        extra = "allow"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
