import { useCallback, useEffect, useState } from 'react'
import {
  Search, Plus, Mail, Phone, Building2, Linkedin, Briefcase,
  ChevronLeft, ChevronRight, X, Clock, Trash2, Target,
  Sparkles, Loader2, Lightbulb, TrendingUp, Megaphone,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { leadService, emailService, type LeadInput } from '@/services/api'
import { LEAD_STATUSES, type Lead, type LeadDetail, type LeadStatus } from '@/types'
import { Badge } from '@/components/ui/badge'
import { getInitials, formatRelativeTime } from '@/utils/formatters'

const statusColors: Record<string, string> = {
  new: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  contacted: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  qualified: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  meeting_booked: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  closed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
}

const statusLabel = (s: string) => s.replace('_', ' ')
const emptyForm: LeadInput = { name: '', email: '', company: '', role: '', linkedin: '', phone: '', status: 'new' }
const LIMIT = 10

export function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sort, setSort] = useState('created_at:desc')
  const [loading, setLoading] = useState(true)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<LeadDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [researching, setResearching] = useState(false)

  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState<LeadInput>(emptyForm)
  const [saving, setSaving] = useState(false)

  const [emailOpen, setEmailOpen] = useState(false)
  const [emailForm, setEmailForm] = useState({ subject: '', body: '' })

  const fetchLeads = useCallback(async () => {
    setLoading(true)
    const [sortField, order] = sort.split(':') as [string, 'asc' | 'desc']
    try {
      const res = await leadService.list({
        page,
        limit: LIMIT,
        status: statusFilter,
        search: search || undefined,
        sort: sortField,
        order,
      })
      setLeads(res.data)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter, search, sort])

  useEffect(() => {
    fetchLeads()
  }, [fetchLeads])

  // Reset to page 1 when filters/search change.
  useEffect(() => {
    setPage(1)
  }, [statusFilter, search, sort])

  const openDetail = async (id: string) => {
    setSelectedId(id)
    setDetailLoading(true)
    try {
      setDetail(await leadService.get(id))
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setDetailLoading(false)
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await leadService.create(form)
      toast.success('Lead added')
      setAddOpen(false)
      setForm(emptyForm)
      fetchLeads()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handleResearch = async () => {
    if (!detail) return
    setResearching(true)
    try {
      const insight = await leadService.research(detail.id)
      // Optimistically show the new insight without a full re-fetch.
      setDetail((prev) => (prev ? { ...prev, insight } : prev))
      toast.success('AI research complete')
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setResearching(false)
    }
  }

  const handleStatusChange = async (status: LeadStatus) => {
    if (!detail) return
    try {
      await leadService.update(detail.id, { status })
      toast.success('Status updated')
      await openDetail(detail.id)
      fetchLeads()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const handleDelete = async () => {
    if (!detail) return
    if (!confirm(`Delete ${detail.name}? This cannot be undone.`)) return
    try {
      await leadService.delete(detail.id)
      toast.success('Lead deleted')
      setSelectedId(null)
      setDetail(null)
      fetchLeads()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!detail) return
    try {
      await emailService.send({ lead_id: detail.id, subject: emailForm.subject, body: emailForm.body, send: true })
      toast.success('Email sent')
      setEmailOpen(false)
      setEmailForm({ subject: '', body: '' })
      await openDetail(detail.id)
      fetchLeads()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-1">Leads</h1>
          <p className="text-muted-foreground">Manage your sales pipeline</p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="size-4 mr-2" />Add Lead
        </Button>
      </div>

      {/* Filters / search / sort */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative flex-1 w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input placeholder="Search name, company, email..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[170px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {LEAD_STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">{statusLabel(s)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Sort" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="created_at:desc">Newest first</SelectItem>
            <SelectItem value="created_at:asc">Oldest first</SelectItem>
            <SelectItem value="name:asc">Name (A–Z)</SelectItem>
            <SelectItem value="name:desc">Name (Z–A)</SelectItem>
            <SelectItem value="company:asc">Company (A–Z)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Lead List */}
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            [...Array(5)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
          ) : leads.length === 0 ? (
            <Card className="py-12 text-center">
              <CardContent>
                <Target className="size-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No leads yet. Add your first lead.</p>
              </CardContent>
            </Card>
          ) : (
            leads.map((lead) => (
              <Card
                key={lead.id}
                className={`cursor-pointer transition-all hover:shadow-md ${selectedId === lead.id ? 'border-purple-500 shadow-md' : ''}`}
                onClick={() => openDetail(lead.id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar>
                      <AvatarFallback className="bg-gradient-to-br from-purple-100 to-blue-100 dark:from-purple-900/30 dark:to-blue-900/30 text-sm">
                        {getInitials(lead.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm truncate">{lead.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{lead.company || '—'}{lead.role ? ` • ${lead.role}` : ''}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${statusColors[lead.status]}`}>
                          {statusLabel(lead.status)}
                        </span>
                        <span className="text-xs text-muted-foreground">{formatRelativeTime(lead.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}

          {/* Pagination */}
          {!loading && total > 0 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages} • {total} lead{total !== 1 ? 's' : ''}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="size-4" />
                </Button>
                <Button variant="outline" size="icon" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Lead Detail */}
        <div className="lg:col-span-3">
          {!selectedId ? (
            <Card className="flex flex-col items-center justify-center py-20 text-center">
              <Target className="size-12 text-muted-foreground mb-4" />
              <h3 className="font-semibold mb-2">Select a lead</h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                Click a lead to view details, activity timeline, and email history.
              </p>
            </Card>
          ) : detailLoading || !detail ? (
            <Card><CardContent className="p-6 space-y-4"><Skeleton className="h-12 w-48" /><Skeleton className="h-40 w-full" /></CardContent></Card>
          ) : (
            <Card className="sticky top-20">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-12">
                      <AvatarFallback className="text-lg gradient-primary text-white">{getInitials(detail.name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <CardTitle>{detail.name}</CardTitle>
                      <CardDescription>{detail.company || '—'}{detail.role ? ` • ${detail.role}` : ''}</CardDescription>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => { setSelectedId(null); setDetail(null) }}>
                    <X className="size-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Lead Information */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Info icon={Mail} value={detail.email} />
                  <Info icon={Phone} value={detail.phone} />
                  <Info icon={Building2} value={detail.company} />
                  <Info icon={Briefcase} value={detail.role} />
                  <Info icon={Linkedin} value={detail.linkedin} isLink />
                </div>

                <div className="flex items-center gap-3">
                  <Label className="text-sm">Status</Label>
                  <Select value={detail.status} onValueChange={(v) => handleStatusChange(v as LeadStatus)}>
                    <SelectTrigger className="w-[180px] capitalize"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {LEAD_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="capitalize">{statusLabel(s)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={handleResearch} disabled={researching}>
                    {researching ? <Loader2 className="size-4 mr-1 animate-spin" /> : <Sparkles className="size-4 mr-1" />}
                    {researching ? 'Researching...' : detail.insight ? 'Re-run Research' : 'Research Lead'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEmailOpen(true)}><Mail className="size-4 mr-1" />Send Email</Button>
                  <Button size="sm" variant="outline" className="text-destructive" onClick={handleDelete}>
                    <Trash2 className="size-4 mr-1" />Delete
                  </Button>
                </div>

                {/* AI Research Insights (Agent 1 — n8n Lead Research) */}
                {(researching || detail.insight) && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="font-semibold mb-3 flex items-center gap-2">
                        <Sparkles className="size-4 text-purple-500" />AI Research Insights
                      </h3>
                      {researching && !detail.insight ? (
                        <div className="space-y-3">
                          <Skeleton className="h-4 w-24" />
                          <Skeleton className="h-16 w-full" />
                          <Skeleton className="h-12 w-full" />
                        </div>
                      ) : detail.insight ? (
                        <div className="space-y-4">
                          {detail.insight.industry && (
                            <InsightBlock title="Industry">
                              <p className="text-sm">{detail.insight.industry}</p>
                            </InsightBlock>
                          )}
                          {detail.insight.companySummary && (
                            <InsightBlock title="Company Summary">
                              <p className="text-sm text-muted-foreground whitespace-pre-line">{detail.insight.companySummary}</p>
                            </InsightBlock>
                          )}
                          {detail.insight.painPoints.length > 0 && (
                            <InsightBlock title="Pain Points" icon={Lightbulb}>
                              <div className="flex flex-wrap gap-1.5">
                                {detail.insight.painPoints.map((p, i) => (
                                  <Badge key={i} variant="secondary">{p}</Badge>
                                ))}
                              </div>
                            </InsightBlock>
                          )}
                          {detail.insight.salesOpportunities.length > 0 && (
                            <InsightBlock title="Sales Opportunities" icon={TrendingUp}>
                              <div className="flex flex-wrap gap-1.5">
                                {detail.insight.salesOpportunities.map((o, i) => (
                                  <Badge key={i} variant="outline">{o}</Badge>
                                ))}
                              </div>
                            </InsightBlock>
                          )}
                          {detail.insight.recommendedPitch && (
                            <InsightBlock title="Recommended Pitch" icon={Megaphone}>
                              <p className="text-sm text-muted-foreground whitespace-pre-line rounded-lg bg-muted/50 p-3">{detail.insight.recommendedPitch}</p>
                            </InsightBlock>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </>
                )}

                <Separator />

                {/* Activity Timeline */}
                <div>
                  <h3 className="font-semibold mb-3">Activity Timeline</h3>
                  {detail.activities.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No activity yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {detail.activities.map((a) => (
                        <div key={a.id} className="flex items-start gap-3">
                          <div className="size-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                            <Clock className="size-4" />
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium">{a.activityType}</p>
                            {a.notes && <p className="text-xs text-muted-foreground">{a.notes}</p>}
                            <p className="text-xs text-muted-foreground">{formatRelativeTime(a.createdAt)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Separator />

                {/* Email History */}
                <div>
                  <h3 className="font-semibold mb-3">Email History</h3>
                  {detail.emails.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No emails sent yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.emails.map((em) => (
                        <div key={em.id} className="p-3 rounded-lg border border-border">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium">{em.subject}</p>
                            <span className="text-xs capitalize px-2 py-0.5 rounded-full bg-muted">{em.status}</span>
                          </div>
                          {em.body && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{em.body}</p>}
                          <p className="text-xs text-muted-foreground mt-1">{formatRelativeTime(em.createdAt)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Add Lead Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Lead</DialogTitle>
            <DialogDescription>Create a new lead in your CRM.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-3">
            <Field label="Name" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Email" type="email" value={form.email ?? ''} onChange={(v) => setForm({ ...form, email: v })} />
              <Field label="Phone" value={form.phone ?? ''} onChange={(v) => setForm({ ...form, phone: v })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Company" value={form.company ?? ''} onChange={(v) => setForm({ ...form, company: v })} />
              <Field label="Role" value={form.role ?? ''} onChange={(v) => setForm({ ...form, role: v })} />
            </div>
            <Field label="LinkedIn" value={form.linkedin ?? ''} onChange={(v) => setForm({ ...form, linkedin: v })} />
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as LeadStatus })}>
                <SelectTrigger className="capitalize"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LEAD_STATUSES.map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">{statusLabel(s)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Add Lead'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Send Email Dialog */}
      <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Email</DialogTitle>
            <DialogDescription>To {detail?.name}{detail?.email ? ` <${detail.email}>` : ''}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSendEmail} className="space-y-3">
            <Field label="Subject" required value={emailForm.subject} onChange={(v) => setEmailForm({ ...emailForm, subject: v })} />
            <div className="space-y-2">
              <Label>Body</Label>
              <textarea
                className="w-full min-h-[140px] rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                value={emailForm.body}
                onChange={(e) => setEmailForm({ ...emailForm, body: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEmailOpen(false)}>Cancel</Button>
              <Button type="submit"><Mail className="size-4 mr-1" />Send</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Info({ icon: Icon, value, isLink }: { icon: React.ElementType; value?: string | null; isLink?: boolean }) {
  if (!value) return null
  return (
    <div className="flex items-center gap-2 min-w-0">
      <Icon className="size-4 text-muted-foreground flex-shrink-0" />
      {isLink ? (
        <a href={value} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline truncate">{value}</a>
      ) : (
        <span className="text-sm truncate">{value}</span>
      )}
    </div>
  )
}

function InsightBlock({ title, icon: Icon, children }: {
  title: string; icon?: React.ElementType; children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
        {Icon && <Icon className="size-3.5" />}{title}
      </p>
      {children}
    </div>
  )
}

function Field({ label, value, onChange, type = 'text', required }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean
}) {
  return (
    <div className="space-y-2">
      <Label>{label}{required && ' *'}</Label>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} />
    </div>
  )
}
