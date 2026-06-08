import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Sparkles, ArrowRight, TrendingUp, Users, MessageSquare, BarChart3,
  Zap, Shield, Clock, CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

const features = [
  {
    icon: Sparkles,
    title: 'AI Lead Enrichment',
    description: 'Automatically research and score leads with AI-powered insights and engagement signals.',
    color: 'purple',
  },
  {
    icon: MessageSquare,
    title: 'Multi-Channel Follow-ups',
    description: 'Orchestrate automated sequences across Email, WhatsApp, and SMS with smart timing.',
    color: 'blue',
  },
  {
    icon: Zap,
    title: 'Smart Pitch Generator',
    description: 'Generate personalized pitches and proposals in seconds using AI that understands your prospects.',
    color: 'cyan',
  },
  {
    icon: BarChart3,
    title: 'Real-Time Analytics',
    description: 'Track your pipeline, conversion rates, and team performance with live dashboards.',
    color: 'green',
  },
]

const stats = [
  { value: '70%', label: 'Less Manual Work' },
  { value: '3x', label: 'Faster Follow-ups' },
  { value: '45%', label: 'Higher Conversion' },
  { value: '24/7', label: 'AI Working For You' },
]

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 glass bg-background/80 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg gradient-primary flex items-center justify-center">
                <Sparkles className="size-5 text-white" />
              </div>
              <span className="text-xl font-bold">AllinOneSales</span>
            </div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</a>
              <a href="#stats" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Results</a>
              <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Pricing</a>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/auth/login">
                <Button variant="ghost">Sign In</Button>
              </Link>
              <Link to="/auth/signup">
                <Button>Get Started <ArrowRight className="size-4" /></Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 via-transparent to-blue-500/5" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-32">
          <div className="text-center max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <Badge variant="secondary" className="mb-6 px-4 py-1.5">
                <Sparkles className="size-3 mr-1" /> AI-Powered Sales Platform
              </Badge>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight mb-6"
            >
              Close More Deals{' '}
              <span className="bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                with AI
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto"
            >
              Automate lead research, personalize follow-ups, generate pitches, and manage your entire
              pipeline — all powered by intelligent AI agents that work 24/7.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <Link to="/auth/signup">
                <Button size="lg" className="text-lg px-8 h-12">
                  Start Free Trial <ArrowRight className="size-5" />
                </Button>
              </Link>
              <Link to="/dashboard">
                <Button size="lg" variant="outline" className="text-lg px-8 h-12">
                  View Live Demo
                </Button>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section id="stats" className="py-20 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="text-center"
              >
                <div className="text-4xl lg:text-5xl font-extrabold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                  {stat.value}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Everything You Need to{' '}
              <span className="bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                Supercharge Sales
              </span>
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              One platform for lead management, automated follow-ups, AI pitch generation, and real-time analytics.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="h-full hover:shadow-lg transition-shadow duration-300 border-2 hover:border-purple-200 dark:hover:border-purple-800">
                  <CardContent className="p-8">
                    <div className="size-12 rounded-xl gradient-primary flex items-center justify-center mb-4">
                      <feature.icon className="size-6 text-white" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                    <p className="text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Section */}
      <section className="py-20 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-12">Why Sales Teams Choose Us</h2>
          <div className="grid sm:grid-cols-3 gap-8">
            {[
              { icon: Shield, title: 'Enterprise Security', desc: 'SOC2 compliant with end-to-end encryption' },
              { icon: Clock, title: 'Setup in Minutes', desc: 'Import your CRM data and start in 5 minutes' },
              { icon: CheckCircle2, title: 'ROI in 30 Days', desc: 'Average 3x ROI within the first month' },
            ].map((item) => (
              <div key={item.title} className="flex flex-col items-center">
                <div className="size-14 rounded-xl bg-purple-100 dark:bg-purple-900/20 flex items-center justify-center mb-4">
                  <item.icon className="size-7 text-purple-600" />
                </div>
                <h3 className="font-semibold mb-1">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="pricing" className="py-24">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <div className="gradient-primary rounded-2xl p-12 text-white">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Ready to Transform Your Sales?</h2>
            <p className="text-lg text-white/90 mb-8 max-w-xl mx-auto">
              Join 500+ sales teams already using AllinOneSales to close more deals with less effort.
            </p>
            <Link to="/auth/signup">
              <Button size="lg" className="bg-white text-purple-700 hover:bg-white/90 text-lg px-8 h-12">
                Start Free 14-Day Trial <ArrowRight className="size-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="size-6 rounded gradient-primary flex items-center justify-center">
                <Sparkles className="size-3 text-white" />
              </div>
              <span className="font-semibold">AllinOneSales</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} AllinOneSales. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
