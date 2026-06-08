import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Sparkles, Clock, TrendingUp, Zap, Send, Copy, BarChart3,
  CheckCircle, FileText, Star, ThumbsUp,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'

const recentPitches = [
  { company: 'Acme Corp', template: 'Cold Outreach', score: 92, status: 'Sent', time: '2h ago' },
  { company: 'TechStart', template: 'Follow-up', score: 88, status: 'Draft', time: '5h ago' },
  { company: 'DataSystems', template: 'Proposal', score: 95, status: 'Opened', time: '1d ago' },
  { company: 'CloudScale', template: 'Cold Outreach', score: 85, status: 'Replied', time: '2d ago' },
]

const samplePitch = `Dear [Decision Maker],

I noticed that TechStart has been rapidly scaling your sales team over the past quarter — congratulations on the growth! However, I understand that scaling often brings challenges with maintaining personalized outreach and consistent follow-ups.

At AllinOneSales, we've helped companies like yours reduce manual sales tasks by 70% while increasing conversion rates by 45%. Our AI-powered platform automates:

• Lead enrichment and scoring
• Multi-channel follow-up sequences
• Personalized pitch generation

I'd love to show you how we could help TechStart maintain that personal touch while scaling. Would you be open to a 15-minute demo this week?

Best regards,
[Your Name]`

export function PitchGeneratorPage() {
  const [company, setCompany] = useState('')
  const [industry, setIndustry] = useState('')
  const [painPoint, setPainPoint] = useState('')
  const [context, setContext] = useState('')
  const [template, setTemplate] = useState('cold_outreach')
  const [generatedPitch, setGeneratedPitch] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)

  const handleGenerate = () => {
    setIsGenerating(true)
    setTimeout(() => {
      setGeneratedPitch(samplePitch)
      setIsGenerating(false)
    }, 2000)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-1">Pitch Generator</h1>
        <p className="text-muted-foreground">Create AI-powered personalized pitches in seconds</p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        {[
          { title: 'Pitches Generated', value: '234', icon: FileText, color: 'purple' },
          { title: 'Response Rate', value: '58%', icon: TrendingUp, color: 'green' },
          { title: 'Avg Gen Time', value: '12s', icon: Clock, color: 'blue' },
          { title: 'Time Saved', value: '468h', icon: Zap, color: 'orange' },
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

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Input Form */}
        <Card>
          <CardHeader>
            <CardTitle>Generate a Pitch</CardTitle>
            <CardDescription>Fill in the details and let AI craft a personalized pitch</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Company Name</Label>
              <Input placeholder="e.g. TechStart Inc" value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Industry</Label>
              <Input placeholder="e.g. SaaS, FinTech, Healthcare" value={industry} onChange={(e) => setIndustry(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Pain Point</Label>
              <Textarea placeholder="What problem are they facing?" value={painPoint} onChange={(e) => setPainPoint(e.target.value)} rows={3} />
            </div>
            <div className="space-y-2">
              <Label>Additional Context (optional)</Label>
              <Textarea placeholder="Any additional info about the prospect..." value={context} onChange={(e) => setContext(e.target.value)} rows={2} />
            </div>
            <div className="space-y-2">
              <Label>Template</Label>
              <Select value={template} onValueChange={setTemplate}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cold_outreach">Cold Outreach</SelectItem>
                  <SelectItem value="follow_up">Follow-up</SelectItem>
                  <SelectItem value="proposal">Proposal</SelectItem>
                  <SelectItem value="re_engagement">Re-engagement</SelectItem>
                  <SelectItem value="referral">Referral Request</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={handleGenerate} disabled={isGenerating}>
              <Sparkles className="size-4 mr-2" />
              {isGenerating ? 'Generating...' : 'Generate Pitch'}
            </Button>
          </CardContent>
        </Card>

        {/* Preview Panel */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Preview</CardTitle>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={!generatedPitch}>
                    <Copy className="size-4 mr-1" />Copy
                  </Button>
                  <Button size="sm" disabled={!generatedPitch}>
                    <Send className="size-4 mr-1" />Send
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {generatedPitch ? (
                <div className="prose dark:prose-invert max-w-none">
                  <pre className="whitespace-pre-wrap text-sm font-sans bg-muted/50 rounded-lg p-4 border">
                    {generatedPitch}
                  </pre>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                  <Sparkles className="size-12 mb-4 opacity-30" />
                  <p>Fill in the form and click Generate to see your AI-powered pitch here</p>
                </div>
              )}
            </CardContent>
          </Card>

          {generatedPitch && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">AI Quality Score</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { label: 'Personalization', score: 92, icon: Star },
                    { label: 'Engagement', score: 88, icon: ThumbsUp },
                    { label: 'Clarity', score: 95, icon: CheckCircle },
                  ].map((metric) => (
                    <div key={metric.label} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <metric.icon className="size-4 text-purple-600" />
                        <span className="text-sm">{metric.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                          <div className="h-full gradient-primary rounded-full" style={{ width: `${metric.score}%` }} />
                        </div>
                        <span className="text-sm font-semibold">{metric.score}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Recent Pitches */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Pitches</CardTitle>
          <CardDescription>Your recently generated pitches</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentPitches.map((pitch, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-lg bg-purple-100 dark:bg-purple-900/20 flex items-center justify-center">
                    <FileText className="size-4 text-purple-600" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{pitch.company}</p>
                    <p className="text-xs text-muted-foreground">{pitch.template} • {pitch.time}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-semibold text-sm text-purple-600">{pitch.score}%</p>
                    <p className="text-xs text-muted-foreground">Score</p>
                  </div>
                  <Badge variant={pitch.status === 'Replied' ? 'default' : 'secondary'}>{pitch.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
