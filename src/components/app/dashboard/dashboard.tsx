"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  TrendingUp, Newspaper, Crown, BookOpen, NotebookPen, Code2,
  Image as ImageIcon, Activity, ArrowRight, Sparkles, Clock, Shield,
  Bot, Briefcase, Landmark, LineChart, Globe,
} from "lucide-react"
import type { View } from "../shell/app-shell"
import { useAuth } from "../use-auth"

type ActivityLog = {
  id: string
  action: string
  metadata: string | null
  createdAt: string
}

export function Dashboard({ setView }: { setView: (v: View) => void }) {
  const { user } = useAuth()
  const [activity, setActivity] = useState<ActivityLog[]>([])
  const [stats, setStats] = useState({ notes: 0, trades: 0, translations: 0, saved: 0 })

  useEffect(() => {
    fetch("/api/activity").then((r) => r.json()).then((d) => setActivity(d.logs || []))
    // Fetch quick stats from various endpoints (best effort, parallel)
    Promise.allSettled([
      fetch("/api/notes").then((r) => r.json()),
      fetch("/api/trading").then((r) => r.json()),
      fetch("/api/chess").then((r) => r.json()),
      fetch("/api/news/saved").then((r) => r.json()),
    ]).then((results) => {
      const s = { notes: 0, trades: 0, translations: 0, saved: 0 }
      if (results[0].status === "fulfilled") s.notes = (results[0].value.notes || []).length
      if (results[1].status === "fulfilled") s.trades = (results[1].value.history || []).length
      if (results[2].status === "fulfilled") s.translations = (results[2].value.lessons || []).length
      if (results[3].status === "fulfilled") s.saved = (results[3].value.saved || []).length
      setStats(s)
    })
  }, [])

  const modules: Array<{ key: View; title: string; desc: string; icon: any; color: string }> = [
    { key: "agent", title: "Economic Agent", desc: "AI operator: research, build, trade — your permissions", icon: Bot, color: "text-primary" },
    { key: "devspace", title: "Dev Workspace", desc: "Import, run live, edit & export any project", icon: Code2, color: "text-violet-500" },
    { key: "economy", title: "Economy Hub", desc: "Opportunity pipeline & business ledgers", icon: Briefcase, color: "text-orange-500" },
    { key: "treasury", title: "Treasury", desc: "Accounts & Economic Agent capital pools", icon: Landmark, color: "text-emerald-600" },
    { key: "trading", title: "Trading — Paper", desc: "Live crypto prices, risk-managed paper trades", icon: TrendingUp, color: "text-amber-500" },
    { key: "investing", title: "Investing", desc: "Thesis-driven positions with live P/L", icon: LineChart, color: "text-cyan-500" },
    { key: "browser", title: "Browser", desc: "Real tabs & private sessions (desktop)", icon: Globe, color: "text-blue-500" },
    { key: "vector", title: "Vector Studio", desc: "Convert images to SVG vectors", icon: ImageIcon, color: "text-emerald-500" },
    { key: "news", title: "News Intelligence", desc: "Crypto, market & local news", icon: Newspaper, color: "text-sky-500" },
    { key: "chess", title: "Chess Academy", desc: "Openings, tactics, endgames, history", icon: Crown, color: "text-yellow-500" },
    { key: "knowledge", title: "Mindset Library", desc: "Philosophy, strategy, leadership & more", icon: BookOpen, color: "text-rose-500" },
    { key: "workspace", title: "Quick Notes", desc: "Simple notes — open, type, done", icon: NotebookPen, color: "text-teal-500" },
  ]

  return (
    <div className="space-y-6">
      {/* Hero */}
      <Card className="relative overflow-hidden border-border/60">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-transparent to-amber-500/10 pointer-events-none" />
        <CardContent className="relative p-6 md:p-8">
          <div className="flex items-start gap-4">
            <Avatar className="h-14 w-14 border-2 border-background shadow-lg">
              <AvatarFallback className="bg-primary text-primary-foreground text-lg font-bold">
                {(user?.name || user?.username || "U").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                  Welcome back, {user?.name || user?.username}
                </h1>
                {user?.role === "ADMIN" && (
                  <Badge variant="outline" className="border-amber-500/40 text-amber-600">
                    <Shield className="h-3 w-3 mr-1" />
                    Admin
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground mt-1">
                Your all-in-one intelligence &amp; productivity platform. Last login:{" "}
                {user?.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "first session"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
            <StatCard label="Notes" value={stats.notes} icon={NotebookPen} />
            <StatCard label="Trades" value={stats.trades} icon={TrendingUp} />
            <StatCard label="Chess Lessons" value={stats.translations} icon={Crown} />
            <StatCard label="Saved Articles" value={stats.saved} icon={Newspaper} />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Modules grid */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Quick Access
              </CardTitle>
              <CardDescription>Jump into any module</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {modules.map((m) => {
                const Icon = m.icon
                return (
                  <button
                    key={m.key}
                    onClick={() => setView(m.key)}
                    className="group flex flex-col gap-2 rounded-lg border p-4 text-left hover:bg-accent/40 hover:border-primary/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent">
                        <Icon className={`h-5 w-5 ${m.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{m.title}</div>
                        <div className="text-xs text-muted-foreground line-clamp-1">{m.desc}</div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-72 pr-3">
              {activity.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No recent activity</p>
              ) : (
                <ul className="space-y-3">
                  {activity.map((log) => (
                    <li key={log.id} className="flex items-start gap-3 text-sm">
                      <div className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-accent shrink-0">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium capitalize">{formatAction(log.action)}</div>
                        {log.metadata && (
                          <div className="text-xs text-muted-foreground truncate">{log.metadata}</div>
                        )}
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          {new Date(log.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </ScrollArea>
          </CardContent>
          <CardFooter className="border-t pt-3">
            <Button variant="ghost" size="sm" className="w-full" onClick={() => setView("workspace")}>
              Open Workspace
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Workspace overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workspace Overview</CardTitle>
          <CardDescription>Module health &amp; status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {modules.slice(0, 4).map((m, i) => {
              const Icon = m.icon
              const pct = [82, 67, 95, 71][i] || 50
              return (
                <div key={m.key} className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Icon className={`h-4 w-4 ${m.color}`} />
                    <span className="truncate">{m.title}</span>
                  </div>
                  <Progress value={pct} className="h-1.5" />
                  <div className="text-xs text-muted-foreground">{pct}% active</div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: any }) {
  return (
    <div className="rounded-lg border bg-card/50 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{label}</span>
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  )
}

function formatAction(action: string): string {
  return action.replace(/_/g, " ")
}
