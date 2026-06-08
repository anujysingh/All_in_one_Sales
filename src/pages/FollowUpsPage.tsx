import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Clock, Send, Timer, CheckCircle, AlertTriangle, ArrowRight,
  Reply, RefreshCw, Mail, Sparkles, Bot, Loader2, Eye,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { followupService, type FollowupItem, type FollowupOverview } from '@/services/api'
import { formatRelativeTime } from '@/utils/formatters'

const REFRESH_MS = 30_000

const stateBadge: Record<FollowupItem['state'], string> = {
  scheduled: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  due: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  sent: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  replied: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
}

const stateLabel: Record<FollowupItem['state'], string> = {
  scheduled: 'Scheduled',
  due: 'Due — agent picking up',
  sent: 'Follow-up Sent',
  replied: 'Replied — cancelled',
}

function formatClock(ts: string | null): string {
  if (!ts) return '—'
  return new Date(ts).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

/** Countdown to dueAt, e.g. "in 3m 20s" — drives the live "waiting" feel. */
function countdown(dueAt: string | null, now: number): string {
  if (!dueAt) return '—'
  const diff = new Date(dueAt).getTime() - now
  if (diff <= 0) return 'now'
  const mins = Math.floor(diff / 60_000)
  const secs = Math.floor((diff % 60_000) / 1000)
  if (mins >= 60) {
    const hours = Math.floor(mins / 60)
    return `in ${hours}h ${mins % 60}m`
  }
  return mins > 0 ? `in ${mins}m ${secs}s` : `in ${secs}s`
}

/** The Agent 4 + 5 pipeline, rendered as a strip — explains the feature in a demo. */
const pipeline = [
  { icon: Mail, label: 'Email sent' },
  { icon: Eye, label: 'Reply watcher monitors thread' },
  { icon: Timer, label: 'No reply? Wait out delay' },
  { icon: Sparkles, label: 'AI writes follow-up' },
  { icon: Send, label: 'Sent in same thread' },
  { icon: Reply, label: 'Reply detected → chase stops' },
]

const replyTypeBadge: Record<string, string> = {
  positive: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  interested: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  negative: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
}

function formatStamp(ts: string | null): string {
  if (!ts) return ''
  const d = new Date(ts)
  return isNaN(d.getTime())
    ? ''
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** One message bubble in the conversation view. */
function ConversationMessage({
  author, stamp, text, accent, badge,
}: {
  author: string
  stamp: string | null
  text: string
  accent: string
  badge?: React.ReactNode
}) {
  return (
    <div className={`rounded-lg border p-3 ${accent}`}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm font-semibold">{author}{badge}</span>
        <span className="text-xs text-muted-foreground">{formatStamp(stamp)}</span>
      </div>
      <p className="text-sm whitespace-pre-wrap">{text}</p>
    </div>
  )
}

export function FollowUpsPage() {
  const [overview, setOverview] = useState<FollowupOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [selected, setSelected] = useState<FollowupItem | null>(null)

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)
    try {
      setOverview(await followupService.overview())
      if (manual) toast.success('Follow-up queue refreshed')
    } catch (err) {
      if (manual) toast.error(err instanceof Error ? err.message : 'Failed to load follow-ups')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  // Poll the queue so state changes (scheduled → due → sent) appear live, and
  // tick a 1s clock for the countdowns.
  useEffect(() => {
    load()
    const poll = setInterval(load, REFRESH_MS)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [load])

  // Agent 5 — threads still awaiting a reply (anything not yet replied that
  // has a Gmail thread id is on the reply watcher's list).
  const watching = (overview?.items ?? []).filter(
    (f) => f.state !== 'replied' && f.gmailThreadId,
  ).length

  const kpis = [
    { title: 'Scheduled', value: overview?.scheduled ?? 0, icon: Clock, color: 'blue' },
    { title: 'Due Now', value: overview?.due ?? 0, icon: AlertTriangle, color: 'yellow' },
    { title: 'Follow-ups Sent', value: overview?.sent ?? 0, icon: CheckCircle, color: 'green' },
    { title: 'Watching for Reply', value: watching, icon: Eye, color: 'cyan' },
    { title: 'Replied (cancelled)', value: overview?.replied ?? 0, icon: Reply, color: 'purple' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-1">Follow-ups</h1>
          <p className="text-muted-foreground">
            AI Follow-up Agent — automatically chases unanswered emails
            {overview && (
              <Badge variant="secondary" className="ml-2">
                <Timer className="size-3 mr-1" />
                delay: {overview.delayMinutes} min
              </Badge>
            )}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => load(true)} disabled={refreshing}>
          {refreshing
            ? <Loader2 className="size-4 mr-1 animate-spin" />
            : <RefreshCw className="size-4 mr-1" />}
          Refresh
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {kpis.map((kpi, i) => (
          <motion.div key={kpi.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{kpi.title}</p>
                    <p className="text-2xl font-bold mt-1">{kpi.value}</p>
                  </div>
                  <div className={`size-10 rounded-lg bg-${kpi.color}-100 dark:bg-${kpi.color}-900/20 flex items-center justify-center`}>
                    <kpi.icon className={`size-5 text-${kpi.color}-600`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* How it works — Agent 4 pipeline strip */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-center gap-2 md:gap-4">
            {pipeline.map((step, i) => (
              <div key={step.label} className="flex items-center gap-2 md:gap-4">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg gradient-primary flex items-center justify-center text-white">
                    <step.icon className="size-4" />
                  </div>
                  <span className="text-sm font-medium whitespace-nowrap">{step.label}</span>
                </div>
                {i < pipeline.length - 1 && <ArrowRight className="size-4 text-muted-foreground shrink-0" />}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Follow-up queue */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="size-5 mr-2 animate-spin" />Loading follow-up queue…
            </div>
          ) : !overview || overview.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Bot className="size-10 text-muted-foreground mb-3" />
              <p className="font-medium">No emails in the follow-up queue</p>
              <p className="text-sm text-muted-foreground mt-1">
                Send an email from the Email Center — if the lead doesn't reply within{' '}
                {overview?.delayMinutes ?? 5} minutes, the agent follows up automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Lead</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Original Email</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Sent</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Follow-up</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.items.map((f) => (
                    <tr
                      key={f.emailId}
                      onClick={() => setSelected(f)}
                      title="Click to view the conversation"
                      className="border-b last:border-0 hover:bg-muted/30 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-sm">{f.leadName ?? 'Unknown lead'}</p>
                        <p className="text-xs text-muted-foreground">
                          {[f.leadCompany, f.leadEmail].filter(Boolean).join(' • ')}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-sm max-w-72 truncate" title={f.subject}>{f.subject}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">
                        {f.sentAt ? formatRelativeTime(f.sentAt) : '—'}
                      </td>
                      <td className="px-4 py-3 text-sm whitespace-nowrap">
                        {f.state === 'scheduled' && (
                          <span className="text-muted-foreground">
                            due {countdown(f.dueAt, now)}
                            <span className="block text-xs">{formatClock(f.dueAt)}</span>
                          </span>
                        )}
                        {f.state === 'due' && (
                          <span className="text-yellow-600 dark:text-yellow-400 font-medium">
                            queued for next agent run
                          </span>
                        )}
                        {f.state === 'sent' && (
                          <span>
                            {formatClock(f.followupSentAt)}
                            {f.gmailThreadId && (
                              <Badge variant="secondary" className="ml-2 text-xs">
                                <Reply className="size-3 mr-1" />same thread
                              </Badge>
                            )}
                          </span>
                        )}
                        {f.state === 'replied' && (
                          <span className="text-muted-foreground">not needed — lead replied</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ${stateBadge[f.state]}`}>
                          {stateLabel[f.state]}
                        </span>
                        {f.state !== 'replied' && f.gmailThreadId && (
                          <span
                            className="flex items-center gap-1 mt-1 text-[11px] text-cyan-600 dark:text-cyan-400"
                            title="The reply watcher (Agent 5) checks this Gmail thread every 5 minutes"
                          >
                            <Eye className="size-3" />watching thread
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Conversation view — Agents 3, 4, 5 on one screen */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {selected.leadName ?? 'Unknown lead'}
                  <span className={`text-xs px-2 py-1 rounded-full font-normal ${stateBadge[selected.state]}`}>
                    {stateLabel[selected.state]}
                  </span>
                </DialogTitle>
                <DialogDescription>
                  {[selected.leadCompany, selected.leadEmail].filter(Boolean).join(' • ')}
                  {selected.gmailThreadId && ' • one Gmail thread'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                {/* Agent 3 — the original outreach */}
                <ConversationMessage
                  author="You"
                  stamp={selected.sentAt}
                  text={selected.body || `(subject) ${selected.subject}`}
                  accent="bg-muted/40"
                />

                {/* Agent 4 — the AI follow-up */}
                {selected.followupSentAt && (
                  <ConversationMessage
                    author="AI Follow-up"
                    stamp={selected.followupSentAt}
                    text={selected.followupBody || '(follow-up sent in the same thread — text not captured for this email)'}
                    accent="border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-900/10"
                    badge={<Sparkles className="inline size-3.5 ml-1 text-amber-500" />}
                  />
                )}

                {/* Agent 5 — the lead's reply */}
                {selected.state === 'replied' && (
                  <ConversationMessage
                    author={selected.leadName ?? selected.replyFrom ?? 'Lead'}
                    stamp={selected.replyReceivedAt}
                    text={selected.replyBody || '(reply detected — text not captured for this email)'}
                    accent="border-green-300 dark:border-green-700 bg-green-50/50 dark:bg-green-900/10"
                    badge={
                      selected.replyType ? (
                        <span className={`ml-2 text-[10px] px-1.5 py-0.5 rounded-full font-medium ${replyTypeBadge[selected.replyType] ?? 'bg-muted text-muted-foreground'}`}>
                          {selected.replyType}
                        </span>
                      ) : undefined
                    }
                  />
                )}

                {/* Still waiting */}
                {selected.state !== 'replied' && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground pl-1">
                    <Eye className="size-4 text-cyan-600" />
                    Watching this thread for a reply…
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
