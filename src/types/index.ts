// ----------------------------- Core CRM types -----------------------------

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'meeting_booked'
  | 'closed'

export const LEAD_STATUSES: LeadStatus[] = [
  'new',
  'contacted',
  'qualified',
  'meeting_booked',
  'closed',
]

export interface Lead {
  id: string
  userId: string
  name: string
  email?: string | null
  company?: string | null
  role?: string | null
  linkedin?: string | null
  phone?: string | null
  status: LeadStatus
  createdAt: string
  updatedAt: string
}

export interface Activity {
  id: string
  leadId: string
  activityType: string
  notes?: string | null
  createdAt: string
}

export type EmailStatus = 'draft' | 'sent' | 'replied'

export interface Email {
  id: string
  userId: string
  leadId: string
  campaignId?: string | null
  subject: string
  body?: string | null
  status: EmailStatus
  sentAt?: string | null
  createdAt: string
  leadName?: string | null
}

export interface LeadInsight {
  id: string
  leadId: string
  industry?: string | null
  companySummary?: string | null
  painPoints: string[]
  salesOpportunities: string[]
  recommendedPitch?: string | null
  createdAt: string
  updatedAt: string
}

export interface LeadDetail extends Lead {
  activities: Activity[]
  emails: Email[]
  insight?: LeadInsight | null
}

export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed'

export interface Campaign {
  id: string
  userId: string
  name: string
  description?: string | null
  status: CampaignStatus
  leadsCount: number
  createdAt: string
}

export interface DashboardMetrics {
  totalLeads: number
  contactedLeads: number
  qualifiedLeads: number
  emailsSent: number
  replies: number
}

export interface StatusCount {
  status: string
  count: number
}

export interface Analytics {
  leadCount: number
  emailsSent: number
  replies: number
  conversionRate: number
  leadsByStatus: StatusCount[]
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface ApiError {
  detail: string
  status: number
}
