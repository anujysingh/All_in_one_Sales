import { useCallback, useEffect, useState } from 'react'
import { Mail, Send, Save, Reply, Inbox, FilePen, Sparkles, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { emailService, leadService } from '@/services/api'
import type { Email, Lead } from '@/types'
import { formatRelativeTime } from '@/utils/formatters'

const statusColors: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  sent: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  replied: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
}

const blank = { id: '', leadId: '', subject: '', body: '' }

export function EmailCenterPage() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [emails, setEmails] = useState<Email[]>([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)

  const fetchHistory = useCallback(async () => {
    setLoading(true)
    try {
      setEmails(await emailService.history({ status: filter }))
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    leadService.list({ limit: 100 }).then((r) => setLeads(r.data)).catch((e) => toast.error(e.message))
  }, [])

  useEffect(() => { fetchHistory() }, [fetchHistory])

  const reset = () => setDraft(blank)

  const persist = async (send: boolean) => {
    if (!draft.leadId) return toast.error('Select a lead')
    if (!draft.subject) return toast.error('Subject is required')
    setBusy(true)
    try {
      if (draft.id) {
        await emailService.update(draft.id, { lead_id: draft.leadId, subject: draft.subject, body: draft.body, send })
      } else {
        await emailService.send({ lead_id: draft.leadId, subject: draft.subject, body: draft.body, send })
      }
      toast.success(send ? 'Email sent' : 'Draft saved')
      reset()
      fetchHistory()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Agent 2 — ask the n8n Email Generator for a personalised draft.
  const generateDraft = async () => {
    if (!draft.leadId) return toast.error('Select a lead first')
    setGenerating(true)
    try {
      const d = await emailService.generateDraft(draft.leadId)
      setDraft({ ...draft, subject: d.subject, body: d.body })
      toast.success('Draft generated — review and edit before sending')
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setGenerating(false)
    }
  }

  const editDraft = (em: Email) => {
    setDraft({ id: em.id, leadId: em.leadId, subject: em.subject, body: em.body ?? '' })
  }

  const markReplied = async (em: Email) => {
    try {
      await emailService.markReplied(em.id)
      toast.success('Marked as replied')
      fetchHistory()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-1">Email Center</h1>
        <p className="text-muted-foreground">Draft, send, and track your outreach emails</p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Composer */}
        <div className="lg:col-span-2">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FilePen className="size-5" />{draft.id ? 'Edit Draft' : 'Compose'}
              </CardTitle>
              <CardDescription>{draft.id ? 'Editing an existing draft' : 'Write a new email'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label>Lead *</Label>
                <Select value={draft.leadId} onValueChange={(v) => setDraft({ ...draft, leadId: v })} disabled={!!draft.id}>
                  <SelectTrigger><SelectValue placeholder="Select a lead" /></SelectTrigger>
                  <SelectContent>
                    {leads.map((l) => (
                      <SelectItem key={l.id} value={l.id}>{l.name}{l.company ? ` — ${l.company}` : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Subject *</Label>
                <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Body</Label>
                <textarea
                  className="w-full min-h-[180px] rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                  placeholder="Write your message..."
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  variant="secondary"
                  onClick={generateDraft}
                  disabled={generating || busy || !draft.leadId}
                >
                  {generating
                    ? <Loader2 className="size-4 mr-1 animate-spin" />
                    : <Sparkles className="size-4 mr-1" />}
                  {generating ? 'Generating…' : 'Generate Email'}
                </Button>
                <Button onClick={() => persist(true)} disabled={busy || generating}><Send className="size-4 mr-1" />Send</Button>
                <Button variant="outline" onClick={() => persist(false)} disabled={busy || generating}><Save className="size-4 mr-1" />Save Draft</Button>
                {draft.id && <Button variant="ghost" onClick={reset}>New</Button>}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* History */}
        <div className="lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2"><Inbox className="size-4" />History</h2>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="draft">Drafts</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="replied">Replied</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            [...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
          ) : emails.length === 0 ? (
            <Card className="py-12 text-center">
              <CardContent>
                <Mail className="size-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No emails here yet.</p>
              </CardContent>
            </Card>
          ) : (
            emails.map((em) => (
              <Card key={em.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm truncate">{em.subject}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${statusColors[em.status]}`}>{em.status}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">To: {em.leadName ?? '—'} • {formatRelativeTime(em.createdAt)}</p>
                      {em.body && <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{em.body}</p>}
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    {em.status === 'draft' && (
                      <Button size="sm" variant="outline" onClick={() => editDraft(em)}><FilePen className="size-4 mr-1" />Edit</Button>
                    )}
                    {em.status === 'sent' && (
                      <Button size="sm" variant="outline" onClick={() => markReplied(em)}><Reply className="size-4 mr-1" />Mark replied</Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
