import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowDown, ArrowRight, Bot, CalendarCheck, Clock, RefreshCw,
  Loader2, MessageSquare, Sparkles, Timer, Trophy, Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  analyticsService,
  type AnalyticsSummary,
  type FunnelData,
  type PerformanceMetricsData,
  type RepliesOverview,
} from '@/services/api'
import { formatRelativeTime } from '@/utils/formatters'

// ----------------------------- Section configs -----------------------------

const funnelStages: { key: keyof FunnelData; label: string }[] = [
  { key: 'leads', label: 'Leads' },
  { key: 'researched', label: 'Researched' },
  { key: 'generated', label: 'Generated' },
  { key: 'sent', label: 'Sent' },
  { key: 'followups', label: 'Follow-ups' },
  { key: 'replied', label: 'Replied' },
  { key: 'meetings', label: 'Meetings' },
  { key: 'won', label: 'Won' },
]

const performanceCards: {
  key: keyof PerformanceMetricsData
  title: string
  formula: string
}[] = [
  { key: 'emailAcceptanceRate', title: 'Email Acceptance', formula: 'sent / generated' },
  { key: 'researchCompletionRate', title: 'Research Completion', formula: 'researched / leads' },
  { key: 'followupAutomationRate', title: 'Follow-up Automation', formula: 'follow-ups / sent' },
  { key: 'replyRate', title: 'Reply Rate', formula: 'replies / sent' },
  { key: 'meetingConversionRate', title: 'Meeting Conversion', formula: 'meetings / replies' },
]

// Time a human SDR would spend on each task the AI automates (minutes).
// Shown verbatim in the UI so the assumption is transparent.
const MINUTES_SAVED = { research: 25, draft: 15, followup: 10 } as const

const pct = (numerator: number, denominator: number): string =>
  denominator > 0 ? `${((numerator / denominator) * 100).toFixed(1)}%` : '—'

export function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)
  const [funnel, setFunnel] = useState<FunnelData | null>(null)
  const [performance, setPerformance] = useState<PerformanceMetricsData | null>(null)
  const [replies, setReplies] = useState<RepliesOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const mounted = useRef(true)

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)
    setError(null)
    try {
      const [s, f, p, r] = await Promise.all([
        analyticsService.summary(),
        analyticsService.funnel(),
        analyticsService.performance(),
        analyticsService.replies(8),
      ])
      if (!mounted.current) return
      setSummary(s)
      setFunnel(f)
      setPerformance(p)
      setReplies(r)
      if (manual) toast.success('Analytics refreshed')
    } catch (err) {
      if (!mounted.current) return
      const message = err instanceof Error ? err.message : 'Failed to load analytics'
      setError(message)
      if (manual) toast.error(message)
    } finally {
      if (mounted.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    load()
    return () => {
      mounted.current = false
    }
  }, [load])

  const maxFunnel = Math.max(1, ...funnelStages.map((s) => funnel?.[s.key] ?? 0))

  const conversionRates = [
    { title: 'Lead → Meeting', value: pct(funnel?.meetings ?? 0, funnel?.leads ?? 0), hint: 'north-star conversion', star: true },
    { title: 'Email → Reply', value: pct(funnel?.replied ?? 0, funnel?.sent ?? 0), hint: 'outreach effectiveness' },
    { title: 'Meeting → Won', value: pct(funnel?.won ?? 0, funnel?.meetings ?? 0), hint: 'closing strength' },
    { title: 'Lead → Won', value: pct(funnel?.won ?? 0, funnel?.leads ?? 0), hint: 'end-to-end conversion' },
  ]

  const researched = summary?.researchedLeads ?? 0
  const drafts = summary?.emailsGenerated ?? 0
  const followups = summary?.followupsSent ?? 0
  const minutesSaved =
    researched * MINUTES_SAVED.research + drafts * MINUTES_SAVED.draft + followups * MINUTES_SAVED.followup
  const hoursSaved = minutesSaved / 60

  const automationCards = [
    {
      title: 'AI Research Runs', value: researched.toLocaleString(), icon: Bot,
      hint: `~${MINUTES_SAVED.research} min of manual research each`,
    },
    {
      title: 'AI Drafts Written', value: drafts.toLocaleString(), icon: Sparkles,
      hint: `~${MINUTES_SAVED.draft} min of writing each`,
    },
    {
      title: 'Automated Follow-ups', value: followups.toLocaleString(), icon: Timer,
      hint: `~${MINUTES_SAVED.followup} min each, zero human touches`,
    },
    {
      title: 'Hours Saved', value: hoursSaved.toFixed(1), icon: Clock,
      hint: 'estimated SDR time returned', highlight: true,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-1">Analytics</h1>
          <p className="text-muted-foreground">
            Product performance of the AI SDR system — north star:{' '}
            <span className="font-medium text-foreground">Qualified Meetings Booked</span>
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => load(true)} disabled={refreshing}>
          {refreshing
            ? <Loader2 className="size-4 mr-1 animate-spin" />
            : <RefreshCw className="size-4 mr-1" />}
          Refresh
        </Button>
      </div>

      {error && !loading && (
        <Card className="border-red-300 dark:border-red-800">
          <CardContent className="p-4 flex items-center justify-between">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <Button size="sm" variant="outline" onClick={() => load(true)}>Retry</Button>
          </CardContent>
        </Card>
      )}

      {/* North-star hero strip */}
      <Card className="border-indigo-400 dark:border-indigo-600">
        <CardContent className="p-5">
          {loading ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
              <div className="flex items-center gap-3">
                <div className="size-12 rounded-xl gradient-primary flex items-center justify-center text-white">
                  <CalendarCheck className="size-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    Meetings Booked <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0">★ North Star</Badge>
                  </p>
                  <p className="text-3xl font-bold">{summary?.meetingsBooked ?? 0}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <ArrowRight className="size-4" />
                <div>
                  <p className="text-xs">Lead → Meeting</p>
                  <p className="text-xl font-semibold text-foreground">{pct(funnel?.meetings ?? 0, funnel?.leads ?? 0)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Trophy className="size-4 text-yellow-600" />
                <div>
                  <p className="text-xs">Opportunities Won</p>
                  <p className="text-xl font-semibold text-foreground">{summary?.opportunitiesWon ?? 0}</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sales funnel */}
        <Card>
          <CardHeader>
            <CardTitle>Sales Funnel</CardTitle>
            <CardDescription>Distinct leads reaching each stage, with step conversion</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[360px] w-full" />
            ) : (
              <div className="space-y-1.5">
                {funnelStages.map((stage, i) => {
                  const value = funnel?.[stage.key] ?? 0
                  const prev = i > 0 ? funnel?.[funnelStages[i - 1].key] ?? 0 : null
                  const stepRate = prev ? Math.round((value / prev) * 100) : null
                  const width = Math.max(4, (value / maxFunnel) * 100)
                  return (
                    <div key={stage.key}>
                      {i > 0 && (
                        <div className="flex items-center gap-1 pl-28 py-0.5 text-[11px] text-muted-foreground">
                          <ArrowDown className="size-3" />
                          {prev ? `${stepRate}%` : '—'}
                        </div>
                      )}
                      <div className="flex items-center gap-3">
                        <span className="w-24 shrink-0 text-sm text-muted-foreground text-right">{stage.label}</span>
                        <div className="flex-1">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${width}%` }}
                            transition={{ delay: i * 0.07, duration: 0.4 }}
                            className="h-7 rounded-md gradient-primary flex items-center justify-end pr-2 min-w-[2rem]"
                          >
                            <span className="text-xs font-semibold text-white">{value}</span>
                          </motion.div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* AI performance metrics */}
        <Card>
          <CardHeader>
            <CardTitle>AI Performance Metrics</CardTitle>
            <CardDescription>How effectively each agent converts its stage</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[360px] w-full" />
            ) : (
              <div className="space-y-5">
                {performanceCards.map((m) => {
                  const value = performance?.[m.key] ?? 0
                  return (
                    <div key={m.key}>
                      <div className="flex items-baseline justify-between mb-1">
                        <div>
                          <span className="text-sm font-medium">{m.title}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{m.formula}</span>
                        </div>
                        <span className="text-lg font-bold">{value.toFixed(1)}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, value)}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full rounded-full gradient-primary"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Conversion rates */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Conversion Rates</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {conversionRates.map((c, i) => (
            <motion.div key={c.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className={c.star ? 'border-indigo-400 dark:border-indigo-600' : ''}>
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground">{c.title}</p>
                  {loading ? (
                    <Skeleton className="h-8 w-16 mt-1" />
                  ) : (
                    <p className="text-2xl font-bold mt-1">{c.value}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">{c.hint}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Latest replies + sentiment (Agent 5) */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="size-4 text-green-600" />Latest Replies
              </CardTitle>
              <CardDescription>What leads are saying, detected by the reply watcher</CardDescription>
            </div>
            {replies && (
              <div className="flex flex-wrap gap-2 text-xs font-medium">
                <span className="px-2.5 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">
                  Positive: {replies.positive}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                  Interested: {replies.interested}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                  Negative: {replies.negative}
                </span>
                {replies.unclassified > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                    Unclassified: {replies.unclassified}
                  </span>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : !replies || replies.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No replies yet — they'll appear here the moment the reply watcher detects one.
            </p>
          ) : (
            <div className="space-y-1">
              {replies.items.map((r) => (
                <div key={r.emailId} className="flex items-start gap-3 py-2.5 border-b last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{r.leadName ?? r.replyFrom ?? 'Unknown'}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {r.replyBody ? `“${r.replyBody}”` : `replied to: ${r.subject}`}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {r.replyType && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                        r.replyType === 'positive'
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                          : r.replyType === 'interested'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                            : r.replyType === 'negative'
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                              : 'bg-muted text-muted-foreground'
                      }`}>
                        {r.replyType}
                      </span>
                    )}
                    {r.receivedAt && (
                      <p className="text-xs text-muted-foreground mt-0.5">{formatRelativeTime(r.receivedAt)}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Automation metrics & hours saved */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Zap className="size-4 text-amber-500" />
          <h2 className="text-lg font-semibold">Automation Impact</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {automationCards.map((c, i) => (
            <motion.div key={c.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className={'highlight' in c && c.highlight ? 'border-amber-400 dark:border-amber-600 shadow-md' : ''}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">{c.title}</p>
                    <c.icon className="size-4 text-muted-foreground" />
                  </div>
                  {loading ? (
                    <Skeleton className="h-8 w-16 mt-1" />
                  ) : (
                    <p className="text-2xl font-bold mt-1">{c.value}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">{c.hint}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Hours saved = research × {MINUTES_SAVED.research} min + drafts × {MINUTES_SAVED.draft} min +
          follow-ups × {MINUTES_SAVED.followup} min, based on typical manual SDR effort per task.
        </p>
      </div>
    </div>
  )
}
