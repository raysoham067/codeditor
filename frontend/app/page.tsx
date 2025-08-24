'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Code, Users, Zap, Shield, GitBranch, Palette, BarChart3, Globe } from 'lucide-react'
import { AuthForm } from '@/components/auth-form'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'

export default function HomePage() {
  const [showAuth, setShowAuth] = useState(false)
  const { user } = useAuth()

  const features = [
    {
      icon: Code,
      title: 'Real-time Collaboration',
      description: 'Code together with your team in real-time with live cursor tracking and presence indicators.'
    },
    {
      icon: Users,
      title: 'Team Management',
      description: 'Invite team members, assign roles, and manage project access with granular permissions.'
    },
    {
      icon: Zap,
      title: 'VS Code Experience',
      description: 'Full VS Code features including IntelliSense, debugging, extensions, and themes.'
    },
    {
      icon: Palette,
      title: 'Design Collaboration',
      description: 'Figma-like canvas for UI design, diagrams, and visual collaboration.'
    },
    {
      icon: BarChart3,
      title: 'Project Management',
      description: 'JIRA-inspired boards, tasks, and issue tracking for development teams.'
    },
    {
      icon: GitBranch,
      title: 'Git Integration',
      description: 'Direct GitHub integration with one-click deployment to Vercel, Netlify, and more.'
    }
  ]

  const stats = [
    { label: 'Active Users', value: '10K+' },
    { label: 'Projects Created', value: '50K+' },
    { label: 'Lines of Code', value: '100M+' },
    { label: 'Countries', value: '150+' }
  ]

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center space-x-2">
            <Code className="h-8 w-8 text-primary" />
            <span className="text-xl font-bold">CodeEditor</span>
          </div>
          
          <div className="flex items-center space-x-4">
            {user ? (
              <Button onClick={() => window.location.href = '/dashboard'}>
                Go to Dashboard
              </Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setShowAuth(true)}>
                  Sign In
                </Button>
                <Button onClick={() => setShowAuth(true)}>
                  Get Started
                </Button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="container px-4 py-24 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
            Collaborate on Code
            <span className="gradient-text block">Like Never Before</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground sm:text-xl max-w-3xl mx-auto">
            A powerful collaborative code editor with real-time collaboration, project management, 
            and design tools. Build amazing things together with your team.
          </p>
          
          <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={() => setShowAuth(true)}>
              Start Coding Together
            </Button>
            <Button variant="outline" size="lg">
              Watch Demo
            </Button>
          </div>
        </motion.div>
      </section>

      {/* Features Section */}
      <section className="container px-4 py-24">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold sm:text-4xl">
            Everything You Need to Code Together
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Powerful features designed for modern development teams
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              viewport={{ once: true }}
              className="group relative p-6 rounded-lg border bg-card hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center space-x-4">
                <div className="p-3 rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <feature.icon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">{feature.title}</h3>
                  <p className="text-muted-foreground mt-1">{feature.description}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Stats Section */}
      <section className="container px-4 py-24 bg-muted/50">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              viewport={{ once: true }}
            >
              <div className="text-3xl font-bold text-primary">{stat.value}</div>
              <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="container px-4 py-24 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="max-w-2xl mx-auto"
        >
          <h2 className="text-3xl font-bold sm:text-4xl">
            Ready to Transform Your Development Workflow?
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Join thousands of developers who are already collaborating more effectively.
          </p>
          <Button size="lg" className="mt-8" onClick={() => setShowAuth(true)}>
            Get Started for Free
          </Button>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/40 bg-muted/50">
        <div className="container px-4 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <Code className="h-6 w-6 text-primary" />
                <span className="text-lg font-bold">CodeEditor</span>
              </div>
              <p className="text-sm text-muted-foreground">
                The future of collaborative development.
              </p>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>Features</li>
                <li>Pricing</li>
                <li>Security</li>
                <li>Roadmap</li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>About</li>
                <li>Blog</li>
                <li>Careers</li>
                <li>Contact</li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>Documentation</li>
                <li>Help Center</li>
                <li>Community</li>
                <li>Status</li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-border/40 mt-8 pt-8 text-center text-sm text-muted-foreground">
            <p>&copy; 2024 CodeEditor. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      {showAuth && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-background border rounded-lg shadow-lg max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold">Welcome Back</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAuth(false)}
                >
                  ✕
                </Button>
              </div>
              <AuthForm onSuccess={() => setShowAuth(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
