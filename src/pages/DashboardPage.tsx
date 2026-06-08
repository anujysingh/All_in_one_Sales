import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Users, Mail, Reply, Search, Sparkles, Send, Timer, CalendarCheck,
  Trophy, RefreshCw, Loader2, Activity as ActivityIcon, Bot,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, XAxis, YAxis,
  Tooltip, ResponsiveContainer,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  analyticsService,
  type ActivityFeedItem,
  type AnalyticsSummary,
} from '@/services/api'
import type { Analytics } from '@/types'
import { formatRelativeTime } from '@/utils/formatters'

// Operational KPIs only — the deep product metrics live on the Analytics page.
const kpiCards = [
  { key: 'totalLeads', title: 'Total Leads', icon: Users, color: 'text-purple-600' },
  { key: 'emailsSent', title: 'Emails Sent', icon: Send, color: 'text-cyan-600' },
  { key: 'repliesReceived', title: 'Replies Received', icon: Reply, color: 'text-green-600' },
  { key: 'meetingsBooked', title: 'Meetings Booked', icon: CalendarCheck, color: 'text-indigo-600', northStar: true },
] as const

const STATUS_COLORS: Record<string, string> = {
  new: '#3b82f6',
  contacted: '#eab308',
  qualified: '#8b5cf6',
  meeting_booked: '#06b6d4',
  closed: '#22c55e',
}

const activityIcons: Record<string, { icon: typeof Mail; color: string }> = {
  'Lead Created': { icon: Users, color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30' },
  'Lead Researched': { icon: Search, color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30' },
  'Email Generated': { icon: Sparkles, color: 'text-fuchsia-600 bg-fuchsia-100 dark:bg-fuchsia-900/30' },
  'Email Sent': { icon: Send, color: 'text-cyan-600 bg-cyan-100 dark:bg-cyan-900/30' },
  'Followup Sent': { icon: Timer, color: 'text-amber-600 bg-amber-100 dark:bg-amber-900/30' },
  'Reply Received': { icon: Reply, color: 'text-green-600 bg-green-100 dark:bg-green-900/30' },
  'Meeting Booked': { icon: CalendarCheck, color: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-900/30' },
  'Opportunity Won': { icon: Trophy, color: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900/30' },
}
const defaultActivityIcon = { icon: ActivityIcon, color: 'text-muted-foreground bg-muted' }

const statusLabel = (s: string) => s.replace('_', ' ')

export function DashboardPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null)
  const [activities, setActivities] = useState<ActivityFeedItem[]>([])
  const [statusData, setStatusData] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const mounted = useRef(true)

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)
    setError(null)
    try {
      const [s, a, st] = await Promise.all([
        analyticsService.summary(),
        analyticsService.activities({ limit: 10 }),
        analyticsService.get(),
      ])
      if (!mounted.current) return
      setSummary(s)
      setActivities(a)
      setStatusData(st)
      if (manual) toast.success('Dashboard refreshed')
    } catch (err) {
      if (!mounted.current) return
      const message = err instanceof Error ? err.message : 'Failed to load dashboard'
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

  const chartData = (statusData?.leadsByStatus ?? []).map((s) => ({
    name: statusLabel(s.status),
    status: s.status,
    count: s.count,
  }))

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-1">Dashboard</h1>
          <p className="text-muted-foreground">Your sales pipeline at a glance.</p>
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

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card, i) => (
          <motion.div
            key={card.key}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className={'northStar' in card && card.northStar ? 'border-indigo-400 dark:border-indigo-600 shadow-md' : ''}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {card.title}
                  {'northStar' in card && card.northStar && (
                    <Badge className="ml-2 text-[10px] px-1.5 py-0" variant="secondary">★ North Star</Badge>
                  )}
                </CardTitle>
                <card.icon className={`size-4 ${card.color}`} />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <div className="text-3xl font-bold">{(summary?.[card.key] ?? 0).toLocaleString()}</div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent activity */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest events across leads and agents</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}
              </div>
            ) : activities.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Bot className="size-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  No activity yet — add a lead and run Research to get started.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {activities.map((a) => {
                  const { icon: Icon, color } = activityIcons[a.activityType] ?? defaultActivityIcon
                  return (
                    <div key={a.id} className="flex items-center gap-3 py-2 border-b last:border-0">
                      <div className={`size-8 shrink-0 rounded-lg flex items-center justify-center ${color}`}>
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          {a.activityType}
                          {a.leadName && <span className="text-muted-foreground font-normal"> — {a.leadName}</span>}
                        </p>
                        {a.notes && <p className="text-xs text-muted-foreground truncate">{a.notes}</p>}
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatRelativeTime(a.createdAt)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Lead status distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Lead Status Distribution</CardTitle>
            <CardDescription>Where your pipeline stands right now</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : chartData.every((d) => d.count === 0) ? (
              <div className="h-[300px] flex items-center justify-center text-sm text-muted-foreground">
                No leads yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="name" className="text-xs" />
                  <YAxis allowDecimals={false} className="text-xs" />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? '#8b5cf6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pipeline share */}
      <Card>
        <CardHeader>
          <CardTitle>Pipeline Breakdown</CardTitle>
          <CardDescription>Share of leads per status</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-[260px] w-full" />
          ) : chartData.every((d) => d.count === 0) ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={chartData} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={95} label>
                  {chartData.map((entry) => (
                    <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? '#8b5cf6'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
