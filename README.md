# AllinOneSales CRM

A solid sales CRM — **no AI, no agents** (those come in a later phase). Built with:

- **Frontend:** React 19 + Vite + TypeScript + Tailwind + Supabase Auth
- **Backend:** FastAPI + SQLAlchemy
- **Auth:** Supabase Auth (the SPA authenticates; the backend verifies Supabase JWTs)
- **Database:** Supabase Postgres

## Modules

| # | Module | What it does |
|---|--------|--------------|
| 1 | **Authentication** | Login / Signup / Forgot Password via Supabase Auth |
| 2 | **Dashboard** | Metrics: Total / Contacted / Qualified leads, Emails Sent, Replies |
| 3 | **Lead Management** | Add lead, list (search / filter / sort / pagination), detail with activity timeline + email history |
| 4 | **Campaigns** | Create campaigns, assign leads |
| 5 | **Email Center** | Draft / edit / send emails, view history (no AI) |
| 6 | **Analytics** | Lead count, emails sent, replies, conversion rate, charts |

---

## 1. One-time Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. **Enable email auth:** Dashboard → Authentication → Providers → Email (on). For quick local testing you may turn **off** "Confirm email" so signups log in immediately.
3. Collect these values:
   | Value | Where |
   |-------|-------|
   | Project URL | Project Settings → API → Project URL |
   | Anon public key | Project Settings → API → `anon` `public` |
   | JWT Secret | Project Settings → API → JWT Settings → JWT Secret |
   | DB connection string | Project Settings → Database → Connection string → URI |

> Tables are created automatically by the backend on startup (SQLAlchemy `create_all`).
> A reference schema is in `backend/supabase_schema.sql` if you prefer to run it manually in the Supabase SQL editor.

## 2. Configure environment

Copy `.env.example` to `.env` in the **project root** (both Vite and the backend read it):

```env
# Frontend (browser)
VITE_SUPABASE_URL=https://YOUR_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
VITE_API_BASE=/api/v1

# Backend
DATABASE_URL=postgresql+psycopg2://postgres:YOUR_DB_PASSWORD@db.YOUR_REF.supabase.co:5432/postgres
SUPABASE_URL=https://YOUR_REF.supabase.co
SUPABASE_JWT_SECRET=YOUR_JWT_SECRET
CORS_ORIGINS=http://localhost:5173
```

> Note: take the connection string from Supabase and change the prefix to `postgresql+psycopg2://`.

## 3. Install & run

**Backend** (terminal 1, from project root):
```powershell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn backend.main:app --reload --port 8000
```
- API docs: http://localhost:8000/docs

**Frontend** (terminal 2, from project root):
```powershell
npm install
npm run dev
```
- App: http://localhost:5173  (Vite proxies `/api` → `http://localhost:8000`)

Sign up a user, then start adding leads.

---

## Backend API (all under `/api/v1`, all require a Supabase Bearer token)

```
GET    /dashboard                       Dashboard metrics

POST   /leads                           Create lead
GET    /leads?page&limit&status&search&sort&order   List (paginated)
GET    /leads/{id}                      Detail + activities + emails
PUT    /leads/{id}                      Update
DELETE /leads/{id}                      Delete

GET    /campaigns                       List
POST   /campaigns                       Create
PUT    /campaigns/{id}                  Update
DELETE /campaigns/{id}                  Delete
GET    /campaigns/{id}/leads            Assigned leads
POST   /campaigns/{id}/leads            Assign leads {lead_ids:[...]}
DELETE /campaigns/{id}/leads/{leadId}   Unassign

POST   /emails/send                     Send (or save draft if send=false)
GET    /emails/history?lead_id&status   History
PUT    /emails/{id}                     Edit draft / send
POST   /emails/{id}/reply               Mark replied

GET    /analytics                       Lead count, emails, replies, conversion rate, leads-by-status
```

**Lead statuses:** `new · contacted · qualified · meeting_booked · closed`
Every row is scoped to the authenticated Supabase user (`user_id` = JWT `sub`).

## Notes

- The previous AI features (Pitch Generator, Quotations, Workflows, Follow-ups, AI Chat) are
  **preserved on disk but excluded from the build** (`tsconfig.json` `exclude` + legacy backend
  route files left un-mounted) for the next AI phase.
- Without `SUPABASE_JWT_SECRET`/`DATABASE_URL`, the backend falls back to a local SQLite file so it
  still boots — but auth-protected routes return 500 until the JWT secret is set.
