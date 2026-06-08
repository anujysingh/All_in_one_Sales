import { useCallback, useEffect, useState } from 'react'
import { Plus, Megaphone, Users, Trash2, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { campaignService, leadService } from '@/services/api'
import type { Campaign, CampaignStatus, Lead } from '@/types'

const CAMPAIGN_STATUSES: CampaignStatus[] = ['draft', 'active', 'paused', 'completed']
const statusColors: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  paused: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  completed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
}

export function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)

  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', status: 'draft' as CampaignStatus })
  const [saving, setSaving] = useState(false)

  const [manage, setManage] = useState<Campaign | null>(null)

  const fetchCampaigns = useCallback(async () => {
    setLoading(true)
    try {
      setCampaigns(await campaignService.list())
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchCampaigns() }, [fetchCampaigns])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await campaignService.create(form)
      toast.success('Campaign created')
      setCreateOpen(false)
      setForm({ name: '', description: '', status: 'draft' })
      fetchCampaigns()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handleStatus = async (c: Campaign, status: CampaignStatus) => {
    try {
      await campaignService.update(c.id, { status })
      toast.success('Updated')
      fetchCampaigns()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const handleDelete = async (c: Campaign) => {
    if (!confirm(`Delete campaign "${c.name}"?`)) return
    try {
      await campaignService.delete(c.id)
      toast.success('Campaign deleted')
      fetchCampaigns()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-1">Campaigns</h1>
          <p className="text-muted-foreground">Group leads into outreach campaigns</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}><Plus className="size-4 mr-2" />New Campaign</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          [...Array(3)].map((_, i) => <Skeleton key={i} className="h-44 w-full" />)
        ) : campaigns.length === 0 ? (
          <Card className="md:col-span-2 lg:col-span-3 py-12 text-center">
            <CardContent>
              <Megaphone className="size-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No campaigns yet. Create your first one.</p>
            </CardContent>
          </Card>
        ) : (
          campaigns.map((c) => (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{c.name}</CardTitle>
                    <CardDescription className="line-clamp-2">{c.description || 'No description'}</CardDescription>
                  </div>
                  <Badge className={`capitalize ${statusColors[c.status]}`}>{c.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="size-4" />{c.leadsCount} lead{c.leadsCount !== 1 ? 's' : ''}
                </div>
                <div className="flex items-center gap-2">
                  <Select value={c.status} onValueChange={(v) => handleStatus(c, v as CampaignStatus)}>
                    <SelectTrigger className="h-9 flex-1 capitalize"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CAMPAIGN_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="icon" onClick={() => setManage(c)}><UserPlus className="size-4" /></Button>
                  <Button variant="outline" size="icon" className="text-destructive" onClick={() => handleDelete(c)}><Trash2 className="size-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Campaign</DialogTitle>
            <DialogDescription>e.g. Q2 Outreach, PM Outreach, Startup Founders</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as CampaignStatus })}>
                <SelectTrigger className="capitalize"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CAMPAIGN_STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Creating...' : 'Create'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {manage && (
        <ManageLeadsDialog
          campaign={manage}
          onClose={() => setManage(null)}
          onChanged={fetchCampaigns}
        />
      )}
    </div>
  )
}

function ManageLeadsDialog({ campaign, onClose, onChanged }: {
  campaign: Campaign; onClose: () => void; onChanged: () => void
}) {
  const [allLeads, setAllLeads] = useState<Lead[]>([])
  const [assigned, setAssigned] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    (async () => {
      try {
        const [list, current] = await Promise.all([
          leadService.list({ limit: 100 }),
          campaignService.leads(campaign.id),
        ])
        setAllLeads(list.data)
        setAssigned(new Set(current.map((l) => l.id)))
      } catch (e) {
        toast.error((e as Error).message)
      } finally {
        setLoading(false)
      }
    })()
  }, [campaign.id])

  const toggle = (id: string) => {
    setAssigned((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const save = async () => {
    setSaving(true)
    try {
      const current = await campaignService.leads(campaign.id)
      const currentIds = new Set(current.map((l) => l.id))
      const toAdd = [...assigned].filter((id) => !currentIds.has(id))
      const toRemove = [...currentIds].filter((id) => !assigned.has(id))
      if (toAdd.length) await campaignService.assignLeads(campaign.id, toAdd)
      await Promise.all(toRemove.map((id) => campaignService.removeLead(campaign.id, id)))
      toast.success('Leads updated')
      onChanged()
      onClose()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Leads — {campaign.name}</DialogTitle>
          <DialogDescription>Select which leads belong to this campaign.</DialogDescription>
        </DialogHeader>
        <div className="max-h-[320px] overflow-y-auto space-y-1">
          {loading ? (
            [...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)
          ) : allLeads.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No leads available. Add leads first.</p>
          ) : (
            allLeads.map((l) => (
              <label key={l.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted cursor-pointer">
                <input type="checkbox" checked={assigned.has(l.id)} onChange={() => toggle(l.id)} className="size-4" />
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{l.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{l.company || '—'}</p>
                </div>
              </label>
            ))
          )}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || loading}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
