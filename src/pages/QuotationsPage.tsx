import { useState } from 'react'
import { motion } from 'framer-motion'
import { Plus, FileText, DollarSign, Clock, CheckCircle, Eye, Edit, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

const quotations = [
  { id: 'Q-001', client: 'Acme Corporation', title: 'Enterprise Package', total: 50000, status: 'sent', validUntil: 'Jun 15, 2026', items: 3 },
  { id: 'Q-002', client: 'TechStart Inc', title: 'Growth Plan', total: 35000, status: 'accepted', validUntil: 'Jun 10, 2026', items: 5 },
  { id: 'Q-003', client: 'DataSystems LLC', title: 'Custom Solution', total: 45000, status: 'draft', validUntil: 'Jun 20, 2026', items: 4 },
  { id: 'Q-004', client: 'CloudScale Pro', title: 'Starter Package', total: 28000, status: 'rejected', validUntil: 'May 30, 2026', items: 2 },
  { id: 'Q-005', client: 'GrowthLabs', title: 'Premium Suite', total: 60000, status: 'sent', validUntil: 'Jun 25, 2026', items: 6 },
]

const statusColors: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400',
  sent: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  accepted: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  expired: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
}

export function QuotationsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-1">Quotations</h1>
          <p className="text-muted-foreground">Create and manage sales quotations</p>
        </div>
        <Button><Plus className="size-4 mr-2" />New Quotation</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {[
          { title: 'Total Quotations', value: '42', icon: FileText, color: 'purple' },
          { title: 'Total Value', value: '$218,000', icon: DollarSign, color: 'green' },
          { title: 'Pending', value: '8', icon: Clock, color: 'yellow' },
          { title: 'Accepted', value: '24', icon: CheckCircle, color: 'blue' },
        ].map((kpi, i) => (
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

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">ID</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Client</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Title</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Items</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Total</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Valid Until</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {quotations.map((q) => (
                  <tr key={q.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-sm">{q.id}</td>
                    <td className="px-4 py-3 font-medium text-sm">{q.client}</td>
                    <td className="px-4 py-3 text-sm">{q.title}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{q.items} items</td>
                    <td className="px-4 py-3 font-semibold text-sm text-green-600">${q.total.toLocaleString()}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{q.validUntil}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full ${statusColors[q.status]}`}>{q.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="icon" variant="ghost" className="size-8"><Eye className="size-4" /></Button>
                        <Button size="icon" variant="ghost" className="size-8"><Edit className="size-4" /></Button>
                        <Button size="icon" variant="ghost" className="size-8 text-destructive"><Trash2 className="size-4" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
