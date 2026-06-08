import { useState } from 'react'
import { User, Bell, Link, CreditCard, Save, Eye, EyeOff } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'

export function SettingsPage() {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-1">Settings</h1>
        <p className="text-muted-foreground">Manage your account and preferences</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList>
          <TabsTrigger value="profile"><User className="size-4 mr-2" />Profile</TabsTrigger>
          <TabsTrigger value="notifications"><Bell className="size-4 mr-2" />Notifications</TabsTrigger>
          <TabsTrigger value="integrations"><Link className="size-4 mr-2" />Integrations</TabsTrigger>
          <TabsTrigger value="billing"><CreditCard className="size-4 mr-2" />Billing</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>Update your personal details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input defaultValue="John Doe" />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input defaultValue="john@company.com" type="email" />
                </div>
                <div className="space-y-2">
                  <Label>Company</Label>
                  <Input defaultValue="AllinOneSales" />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Input defaultValue="Sales Manager" />
                </div>
              </div>
              <Separator />
              <div className="space-y-4">
                <h3 className="font-semibold">Change Password</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Current Password</Label>
                    <div className="relative">
                      <Input type={showPassword ? 'text' : 'password'} placeholder="••••••••" />
                      <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setShowPassword(!showPassword)}>
                        {showPassword ? <EyeOff className="size-4 text-muted-foreground" /> : <Eye className="size-4 text-muted-foreground" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>New Password</Label>
                    <Input type="password" placeholder="••••••••" />
                  </div>
                </div>
              </div>
              <Button><Save className="size-4 mr-2" />Save Changes</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Choose what notifications you receive</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { label: 'New lead notifications', desc: 'Get notified when a new lead is added' },
                { label: 'Follow-up reminders', desc: 'Reminders for pending follow-ups' },
                { label: 'Deal updates', desc: 'When deals change status' },
                { label: 'AI insights alerts', desc: 'When AI detects important signals' },
                { label: 'Weekly summary', desc: 'Weekly performance digest' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between p-4 rounded-lg border">
                  <div>
                    <p className="font-medium text-sm">{item.label}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:bg-purple-600 after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                  </label>
                </div>
              ))}
              <Button><Save className="size-4 mr-2" />Save Preferences</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <Card>
            <CardHeader>
              <CardTitle>Integrations</CardTitle>
              <CardDescription>Connect your favorite tools</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { name: 'Salesforce', desc: 'Sync leads and opportunities', connected: true },
                { name: 'HubSpot', desc: 'CRM and marketing automation', connected: false },
                { name: 'Gmail', desc: 'Email tracking and sync', connected: true },
                { name: 'Slack', desc: 'Notifications and alerts', connected: false },
                { name: 'Zapier', desc: 'Connect with 5000+ apps', connected: false },
              ].map((integration) => (
                <div key={integration.name} className="flex items-center justify-between p-4 rounded-lg border">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-lg bg-muted flex items-center justify-center font-bold text-sm">
                      {integration.name[0]}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{integration.name}</p>
                      <p className="text-xs text-muted-foreground">{integration.desc}</p>
                    </div>
                  </div>
                  {integration.connected ? (
                    <Badge variant="secondary" className="text-green-600">Connected</Badge>
                  ) : (
                    <Button size="sm" variant="outline">Connect</Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing">
          <Card>
            <CardHeader>
              <CardTitle>Billing & Subscription</CardTitle>
              <CardDescription>Manage your plan and payment methods</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-6 rounded-xl gradient-primary text-white">
                <div>
                  <p className="text-sm text-white/80">Current Plan</p>
                  <p className="text-2xl font-bold">Pro Plan</p>
                  <p className="text-sm text-white/80 mt-1">$99/month • Renews Jun 1, 2026</p>
                </div>
                <Button className="bg-white text-purple-700 hover:bg-white/90">
                  Upgrade
                </Button>
              </div>
              <div>
                <h3 className="font-semibold mb-3">Payment Method</h3>
                <div className="flex items-center justify-between p-4 rounded-lg border">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded bg-muted flex items-center justify-center">
                      <CreditCard className="size-5" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">•••• •••• •••• 4242</p>
                      <p className="text-xs text-muted-foreground">Expires 12/2027</p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline">Update</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
