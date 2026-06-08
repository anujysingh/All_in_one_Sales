import { supabase } from '@/lib/supabase'
import type {
  Activity, Analytics, Campaign, DashboardMetrics, Email, Lead, LeadDetail,
  LeadInsight, LeadStatus, PaginatedResponse,
} from '@/types'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api/v1'

class ApiClient {
  constructor(private baseUrl: string = API_BASE) {}

  private async getHeaders(): Promise<HeadersInit> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token) headers['Authorization'] = `Bearer ${token}`
    return headers
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: { ...(await this.getHeaders()), ...options.headers },
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'An error occurred' }))
      throw new Error(error.detail || `HTTP ${response.status}`)
    }
    if (response.status === 204) return undefined as T
    return response.json()
  }

  get<T>(endpoint: string) {
    return this.request<T>(endpoint)
  }
  post<T>(endpoint: string, data?: unknown) {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    })
  }
  put<T>(endpoint: string, data?: unknown) {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    })
  }
  delete<T>(endpoint: string) {
    return this.request<T>(endpoint, { method: 'DELETE' })
  }
}

export const api = new ApiClient()

// ----------------------------- Mappers (snake_case → camelCase) -----------------------------
/* eslint-disable @typescript-eslint/no-explicit-any */
const mapActivity = (a: any): Activity => ({
  id: a.id,
  leadId: a.lead_id,
  activityType: a.activity_type,
  notes: a.notes,
  createdAt: a.created_at,
})

const mapEmail = (e: any): Email => ({
  id: e.id,
  userId: e.user_id,
  leadId: e.lead_id,
  campaignId: e.campaign_id,
  subject: e.subject,
  body: e.body,
  status: e.status,
  sentAt: e.sent_at,
  createdAt: e.created_at,
  leadName: e.lead_name,
})

const mapInsight = (i: any): LeadInsight => ({
  id: i.id,
  leadId: i.lead_id,
  industry: i.industry,
  companySummary: i.company_summary,
  painPoints: i.pain_points ?? [],
  salesOpportunities: i.sales_opportunities ?? [],
  recommendedPitch: i.recommended_pitch,
  createdAt: i.created_at,
  updatedAt: i.updated_at,
})

const mapLead = (l: any): Lead => ({
  id: l.id,
  userId: l.user_id,
  name: l.name,
  email: l.email,
  company: l.company,
  role: l.role,
  linkedin: l.linkedin,
  phone: l.phone,
  status: l.status,
  createdAt: l.created_at,
  updatedAt: l.updated_at,
})

const mapCampaign = (c: any): Campaign => ({
  id: c.id,
  userId: c.user_id,
  name: c.name,
  description: c.description,
  status: c.status,
  leadsCount: c.leads_count ?? 0,
  createdAt: c.created_at,
})
/* eslint-enable @typescript-eslint/no-explicit-any */

// ----------------------------- Lead service -----------------------------
export interface LeadListParams {
  page?: number
  limit?: number
  status?: string
  search?: string
  sort?: string
  order?: 'asc' | 'desc'
}

export interface LeadInput {
  name: string
  email?: string
  company?: string
  role?: string
  linkedin?: string
  phone?: string
  status?: LeadStatus
}

export const leadService = {
  async list(params: LeadListParams = {}): Promise<PaginatedResponse<Lead>> {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') q.set(k, String(v))
    })
    const res = await api.get<any>(`/leads?${q}`)
    return {
      data: res.data.map(mapLead),
      total: res.total,
      page: res.page,
      limit: res.limit,
      totalPages: res.total_pages,
    }
  },
  async get(id: string): Promise<LeadDetail> {
    const l = await api.get<any>(`/leads/${id}`)
    return {
      ...mapLead(l),
      activities: (l.activities ?? []).map(mapActivity),
      emails: (l.emails ?? []).map(mapEmail),
      insight: l.insight ? mapInsight(l.insight) : null,
    }
  },
  // Agent 1 — trigger the n8n Lead Research Agent. Resolves with the stored insight.
  async research(id: string): Promise<LeadInsight> {
    return mapInsight(await api.post(`/leads/${id}/research`))
  },
  async create(data: LeadInput): Promise<Lead> {
    return mapLead(await api.post('/leads', data))
  },
  async update(id: string, data: Partial<LeadInput>): Promise<Lead> {
    return mapLead(await api.put(`/leads/${id}`, data))
  },
  delete(id: string) {
    return api.delete<{ message: string }>(`/leads/${id}`)
  },
}

// ----------------------------- Campaign service -----------------------------
export const campaignService = {
  async list(): Promise<Campaign[]> {
    return (await api.get<any[]>('/campaigns')).map(mapCampaign)
  },
  async create(data: { name: string; description?: string; status?: string }): Promise<Campaign> {
    return mapCampaign(await api.post('/campaigns', data))
  },
  async update(id: string, data: { name?: string; description?: string; status?: string }): Promise<Campaign> {
    return mapCampaign(await api.put(`/campaigns/${id}`, data))
  },
  delete(id: string) {
    return api.delete<{ message: string }>(`/campaigns/${id}`)
  },
  async leads(id: string): Promise<Lead[]> {
    return (await api.get<any[]>(`/campaigns/${id}/leads`)).map(mapLead)
  },
  assignLeads(id: string, leadIds: string[]) {
    return api.post<{ message: string }>(`/campaigns/${id}/leads`, { lead_ids: leadIds })
  },
  removeLead(id: string, leadId: string) {
    return api.delete<{ message: string }>(`/campaigns/${id}/leads/${leadId}`)
  },
}

// ----------------------------- Email service -----------------------------
export interface EmailSendInput {
  lead_id: string
  subject: string
  body?: string
  campaign_id?: string
  send?: boolean
}

export interface EmailDraft {
  leadId: string
  subject: string
  body: string
}

export const emailService = {
  async send(data: EmailSendInput): Promise<Email> {
    return mapEmail(await api.post('/emails/send', data))
  },
  // Agent 2 — trigger the n8n Email Generator. Resolves with a draft to show
  // in the composer (nothing is persisted until the user saves or sends).
  async generateDraft(leadId: string): Promise<EmailDraft> {
    const d = await api.post<{ lead_id: string; subject: string; body: string }>(
      `/leads/${leadId}/generate-email`,
    )
    return { leadId: d.lead_id, subject: d.subject, body: d.body }
  },
  async history(params: { lead_id?: string; status?: string } = {}): Promise<Email[]> {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') q.set(k, String(v))
    })
    return (await api.get<any[]>(`/emails/history?${q}`)).map(mapEmail)
  },
  async update(id: string, data: EmailSendInput): Promise<Email> {
    return mapEmail(await api.put(`/emails/${id}`, data))
  },
  async markReplied(id: string): Promise<Email> {
    return mapEmail(await api.post(`/emails/${id}/reply`))
  },
}

// ----------------------------- Follow-up service (Agent 4) -----------------------------
export type FollowupState = 'scheduled' | 'due' | 'sent' | 'replied'

export interface FollowupItem {
  emailId: string
  leadId: string
  leadName: string | null
  leadEmail: string | null
  leadCompany: string | null
  subject: string
  body: string | null
  sentAt: string | null
  dueAt: string | null
  followupSentAt: string | null
  followupBody: string | null
  replyBody: string | null
  replyFrom: string | null
  replyReceivedAt: string | null
  replyType: string | null
  gmailThreadId: string | null
  state: FollowupState
}

export interface FollowupOverview {
  delayMinutes: number
  scheduled: number
  due: number
  sent: number
  replied: number
  items: FollowupItem[]
}

// Backend timestamps are naive UTC (no "Z") — tag them so Date parses them as
// UTC instead of local time, keeping the due-time countdowns accurate.
const utc = (ts: string | null): string | null =>
  ts && !/Z|[+-]\d{2}:\d{2}$/.test(ts) ? `${ts}Z` : ts

export const followupService = {
  // Agent 4 visibility — the n8n Follow-up Agent runs on a schedule; this
  // endpoint exposes each sent email's follow-up lifecycle for the UI.
  async overview(): Promise<FollowupOverview> {
    const o = await api.get<any>('/followups/overview')
    return {
      delayMinutes: o.delay_minutes,
      scheduled: o.scheduled,
      due: o.due,
      sent: o.sent,
      replied: o.replied,
      items: (o.items ?? []).map((i: any): FollowupItem => ({
        emailId: i.email_id,
        leadId: i.lead_id,
        leadName: i.lead_name,
        leadEmail: i.lead_email,
        leadCompany: i.lead_company,
        subject: i.subject,
        body: i.body ?? null,
        sentAt: utc(i.sent_at),
        dueAt: utc(i.due_at),
        followupSentAt: utc(i.followup_sent_at),
        followupBody: i.followup_body ?? null,
        replyBody: i.reply_body ?? null,
        replyFrom: i.reply_from ?? null,
        replyReceivedAt: utc(i.reply_received_at),
        replyType: i.reply_type ?? null,
        gmailThreadId: i.gmail_thread_id,
        state: i.state,
      })),
    }
  },
}

// ----------------------------- Dashboard service -----------------------------
export const dashboardService = {
  async get(): Promise<DashboardMetrics> {
    const d = await api.get<any>('/dashboard')
    return {
      totalLeads: d.total_leads,
      contactedLeads: d.contacted_leads,
      qualifiedLeads: d.qualified_leads,
      emailsSent: d.emails_sent,
      replies: d.replies,
    }
  },
}

// ----------------------------- Analytics service -----------------------------
export interface AnalyticsSummary {
  totalLeads: number
  researchedLeads: number
  emailsGenerated: number
  emailsSent: number
  followupsSent: number
  repliesReceived: number
  meetingsBooked: number
  opportunitiesWon: number
}

export interface FunnelData {
  leads: number
  researched: number
  generated: number
  sent: number
  followups: number
  replied: number
  meetings: number
  won: number
}

export interface PerformanceMetricsData {
  emailAcceptanceRate: number
  researchCompletionRate: number
  followupAutomationRate: number
  replyRate: number
  meetingConversionRate: number
}

export interface ActivityFeedItem {
  id: string
  leadId: string
  leadName: string | null
  activityType: string
  notes: string | null
  createdAt: string
}

export interface LatestReply {
  emailId: string
  leadId: string
  leadName: string | null
  subject: string | null
  replyBody: string | null
  replyFrom: string | null
  replyType: string | null
  receivedAt: string | null
}

export interface RepliesOverview {
  positive: number
  interested: number
  negative: number
  unclassified: number
  items: LatestReply[]
}

export const analyticsService = {
  async get(): Promise<Analytics> {
    const a = await api.get<any>('/analytics')
    return {
      leadCount: a.lead_count,
      emailsSent: a.emails_sent,
      replies: a.replies,
      conversionRate: a.conversion_rate,
      leadsByStatus: a.leads_by_status,
    }
  },
  async summary(): Promise<AnalyticsSummary> {
    const s = await api.get<any>('/analytics/summary')
    return {
      totalLeads: s.total_leads ?? 0,
      researchedLeads: s.researched_leads ?? 0,
      emailsGenerated: s.emails_generated ?? 0,
      emailsSent: s.emails_sent ?? 0,
      followupsSent: s.followups_sent ?? 0,
      repliesReceived: s.replies_received ?? 0,
      meetingsBooked: s.meetings_booked ?? 0,
      opportunitiesWon: s.opportunities_won ?? 0,
    }
  },
  async funnel(): Promise<FunnelData> {
    const f = await api.get<any>('/analytics/funnel')
    return {
      leads: f.leads ?? 0,
      researched: f.researched ?? 0,
      generated: f.generated ?? 0,
      sent: f.sent ?? 0,
      followups: f.followups ?? 0,
      replied: f.replied ?? 0,
      meetings: f.meetings ?? 0,
      won: f.won ?? 0,
    }
  },
  async performance(): Promise<PerformanceMetricsData> {
    const p = await api.get<any>('/analytics/performance')
    return {
      emailAcceptanceRate: p.email_acceptance_rate ?? 0,
      researchCompletionRate: p.research_completion_rate ?? 0,
      followupAutomationRate: p.followup_automation_rate ?? 0,
      replyRate: p.reply_rate ?? 0,
      meetingConversionRate: p.meeting_conversion_rate ?? 0,
    }
  },
  async replies(limit = 10): Promise<RepliesOverview> {
    const r = await api.get<any>(`/analytics/replies?limit=${limit}`)
    return {
      positive: r.positive ?? 0,
      interested: r.interested ?? 0,
      negative: r.negative ?? 0,
      unclassified: r.unclassified ?? 0,
      items: (r.items ?? []).map((i: any): LatestReply => ({
        emailId: i.email_id,
        leadId: i.lead_id,
        leadName: i.lead_name,
        subject: i.subject,
        replyBody: i.reply_body,
        replyFrom: i.reply_from,
        replyType: i.reply_type,
        receivedAt: utc(i.received_at),
      })),
    }
  },
  async activities(params: { lead_id?: string; page?: number; limit?: number } = {}): Promise<ActivityFeedItem[]> {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') q.set(k, String(v))
    })
    const res = await api.get<any>(`/analytics/activities?${q}`)
    return (res.data ?? []).map((a: any): ActivityFeedItem => ({
      id: a.id,
      leadId: a.lead_id,
      leadName: a.lead_name,
      activityType: a.activity_type,
      notes: a.notes,
      createdAt: utc(a.created_at) ?? '',
    }))
  },
}
