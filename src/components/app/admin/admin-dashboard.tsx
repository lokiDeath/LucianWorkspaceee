"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Users, Activity, Shield, BarChart3, Flag, Search, Ban, CheckCircle,
  Trash2, ArrowUpCircle, ArrowDownCircle, Lock,
} from "lucide-react"
import { toast } from "sonner"

type User_ = {
  id: string; email: string; username: string; name: string | null;
  role: string; status: string; createdAt: string; lastLoginAt: string | null;
}
type Log_ = {
  id: string; action: string; metadata: string | null; createdAt: string;
  user: { username: string; email: string } | null;
}
type Flag_ = { id: string; key: string; label: string; enabled: boolean }
type Stats = {
  users: number; activeUsers: number; disabledUsers: number; admins: number;
  recentLogins: number; trades: number; notes: number; savedArticles: number;
  translations: number; vectorJobs: number;
}

export function AdminDashboard() {
  const [users, setUsers] = useState<User_[]>([])
  const [logs, setLogs] = useState<Log_[]>([])
  const [flags, setFlags] = useState<Flag_[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [q, setQ] = useState("")
  const [confirm, setConfirm] = useState<{ userId: string; action: string; label: string } | null>(null)

  const load = useCallback(async () => {
    const [u, l, f, s] = await Promise.all([
      fetch("/api/admin/users").then((r) => r.json()),
      fetch("/api/admin/activity").then((r) => r.json()),
      fetch("/api/admin/flags").then((r) => r.json()),
      fetch("/api/admin/stats").then((r) => r.json()),
    ])
    setUsers(u.users || [])
    setLogs(l.logs || [])
    setFlags(f.flags || [])
    setStats(s)
  }, [])

  useEffect(() => { load() }, [load])

  async function performAction(userId: string, action: string) {
    const r = await fetch("/api/admin/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: userId, action }),
    })
    if (r.ok) {
      toast.success("Action performed")
      load()
    } else {
      const j = await r.json()
      toast.error(j.error || "Failed")
    }
  }

  async function toggleFlag(key: string, enabled: boolean) {
    const r = await fetch("/api/admin/flags", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, enabled }),
    })
    if (r.ok) {
      setFlags((fs) => fs.map((f) => (f.key === key ? { ...f, enabled } : f)))
      toast.success(`${enabled ? "Enabled" : "Disabled"} ${key}`)
    }
  }

  const filtered = users.filter((u) =>
    !q || u.email.toLowerCase().includes(q.toLowerCase()) ||
    u.username.toLowerCase().includes(q.toLowerCase()) ||
    (u.name || "").toLowerCase().includes(q.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Shield className="h-6 w-6 text-amber-500" />
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Admin Dashboard</h2>
          <p className="text-sm text-muted-foreground">Secure administration interface — admin access only.</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
        <StatTile label="Total users" value={stats?.users ?? 0} icon={Users} />
        <StatTile label="Active" value={stats?.activeUsers ?? 0} icon={CheckCircle} tone="pos" />
        <StatTile label="Disabled" value={stats?.disabledUsers ?? 0} icon={Ban} tone="neg" />
        <StatTile label="Admins" value={stats?.admins ?? 0} icon={Shield} />
        <StatTile label="Logins (7d)" value={stats?.recentLogins ?? 0} icon={Activity} />
        <StatTile label="Trades" value={stats?.trades ?? 0} icon={BarChart3} />
        <StatTile label="Notes" value={stats?.notes ?? 0} icon={Users} />
        <StatTile label="Saved articles" value={stats?.savedArticles ?? 0} icon={Users} />
        <StatTile label="Translations" value={stats?.translations ?? 0} icon={Users} />
        <StatTile label="Vector jobs" value={stats?.vectorJobs ?? 0} icon={Users} />
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users"><Users className="h-3.5 w-3.5 mr-1.5" /> Users</TabsTrigger>
          <TabsTrigger value="flags"><Flag className="h-3.5 w-3.5 mr-1.5" /> Features</TabsTrigger>
          <TabsTrigger value="activity"><Activity className="h-3.5 w-3.5 mr-1.5" /> Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">User Management</CardTitle>
              <CardDescription>{users.length} registered users</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative mb-3 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search users…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
              </div>
              <ScrollArea className="max-h-[60vh]">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b sticky top-0 bg-card">
                    <tr>
                      <th className="text-left py-2 px-2 font-medium">User</th>
                      <th className="text-left py-2 px-2 font-medium">Role</th>
                      <th className="text-left py-2 px-2 font-medium">Status</th>
                      <th className="text-left py-2 px-2 font-medium">Last login</th>
                      <th className="text-right py-2 px-2 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((u) => (
                      <tr key={u.id} className="border-b last:border-0 hover:bg-accent/30">
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2">
                            <Avatar className="h-7 w-7">
                              <AvatarFallback className="text-[10px] bg-primary/10">
                                {(u.name || u.username).slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="font-medium truncate">{u.name || u.username}</div>
                              <div className="text-xs text-muted-foreground truncate">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <Badge variant="outline" className={u.role === "ADMIN" ? "border-amber-500/40 text-amber-600" : ""}>
                            {u.role}
                          </Badge>
                        </td>
                        <td className="py-2 px-2">
                          <Badge variant={u.status === "ACTIVE" ? "secondary" : "destructive"}>
                            {u.status}
                          </Badge>
                        </td>
                        <td className="py-2 px-2 text-xs text-muted-foreground">
                          {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "—"}
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center justify-end gap-1">
                            {u.status === "ACTIVE" ? (
                              <ActionBtn title="Disable" icon={Ban} tone="neg" onClick={() => setConfirm({ userId: u.id, action: "disable", label: `disable ${u.username}` })} />
                            ) : (
                              <ActionBtn title="Enable" icon={CheckCircle} tone="pos" onClick={() => performAction(u.id, "enable")} />
                            )}
                            {u.role === "USER" ? (
                              <ActionBtn title="Promote to admin" icon={ArrowUpCircle} onClick={() => setConfirm({ userId: u.id, action: "promote", label: `promote ${u.username} to admin` })} />
                            ) : (
                              <ActionBtn title="Demote to user" icon={ArrowDownCircle} onClick={() => setConfirm({ userId: u.id, action: "demote", label: `demote ${u.username} to user` })} />
                            )}
                            <ActionBtn title="Delete user" icon={Trash2} tone="neg" onClick={() => setConfirm({ userId: u.id, action: "delete", label: `DELETE ${u.username} permanently` })} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="flags">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Feature Flags</CardTitle>
              <CardDescription>Globally enable or disable modules for all users.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {flags.map((f) => (
                  <div key={f.key} className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <div className="text-sm font-medium">{f.label}</div>
                      <div className="text-xs text-muted-foreground font-mono">{f.key}</div>
                    </div>
                    <Switch checked={f.enabled} onCheckedChange={(v) => toggleFlag(f.key, v)} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">System Activity</CardTitle>
              <CardDescription>Last 200 events across all users</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="max-h-[60vh]">
                <ul className="space-y-2">
                  {logs.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 text-sm border-b last:border-0 py-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent shrink-0">
                        <Activity className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium capitalize">{l.action.replace(/_/g, " ")}</span>
                          {l.user && <span className="text-xs text-muted-foreground">by {l.user.username}</span>}
                        </div>
                        {l.metadata && <div className="text-xs text-muted-foreground truncate">{l.metadata}</div>}
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">{new Date(l.createdAt).toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4" />
              Confirm action
            </AlertDialogTitle>
            <AlertDialogDescription>
              You are about to <strong>{confirm?.label}</strong>. This action cannot be undone if it is a delete.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm) performAction(confirm.userId, confirm.action)
                setConfirm(null)
              }}
              className={confirm?.action === "delete" ? "bg-rose-600 hover:bg-rose-700" : ""}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function StatTile({ label, value, icon: Icon, tone }: { label: string; value: number; icon: any; tone?: "pos" | "neg" }) {
  const colorMap = { pos: "text-emerald-600", neg: "text-rose-600" }
  return (
    <Card>
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{label}</span>
          <Icon className={`h-4 w-4 ${tone ? colorMap[tone] : "text-muted-foreground"}`} />
        </div>
        <div className={`text-xl font-bold mt-1 ${tone ? colorMap[tone] : ""}`}>{value}</div>
      </CardContent>
    </Card>
  )
}

function ActionBtn({ title, icon: Icon, onClick, tone }: { title: string; icon: any; onClick: () => void; tone?: "pos" | "neg" }) {
  const colors = {
    pos: "text-emerald-600 hover:bg-emerald-500/10",
    neg: "text-rose-600 hover:bg-rose-500/10",
  }
  return (
    <button
      title={title}
      onClick={onClick}
      className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${tone ? colors[tone] : "text-muted-foreground hover:bg-accent"}`}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  )
}
