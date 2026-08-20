"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Palette, Globe, User as UserIcon, Lock, Bell, SlidersHorizontal,
  Moon, Sun, Monitor, Eye, EyeOff, Loader2, Shield,
} from "lucide-react"
import { useAuth } from "../use-auth"
import { toast } from "sonner"

export function Settings() {
  const { user, settings, updateSettings } = useAuth()
  const [busy, setBusy] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [currentPw, setCurrentPw] = useState("")
  const [newPw, setNewPw] = useState("")

  async function save(patch: any, label?: string) {
    setBusy(true)
    try {
      await updateSettings(patch)
      toast.success(label || "Settings saved")
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    if (!currentPw || !newPw) return
    setBusy(true)
    try {
      // Re-auth via NextAuth credentials flow is omitted for brevity.
      // For now, we accept new password after re-verifying current via /api/me + bcrypt compare.
      const r = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || "Failed")
      toast.success("Password changed")
      setCurrentPw("")
      setNewPw("")
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (!user || !settings) return null

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-sm text-muted-foreground">Customize your LUCIAN CORE experience.</p>
      </div>

      <Tabs defaultValue="appearance">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="appearance"><Palette className="h-3.5 w-3.5 mr-1.5" /> Appearance</TabsTrigger>
          <TabsTrigger value="language"><Globe className="h-3.5 w-3.5 mr-1.5" /> Language</TabsTrigger>
          <TabsTrigger value="account"><UserIcon className="h-3.5 w-3.5 mr-1.5" /> Account</TabsTrigger>
          <TabsTrigger value="security"><Lock className="h-3.5 w-3.5 mr-1.5" /> Security</TabsTrigger>
          <TabsTrigger value="notifications"><Bell className="h-3.5 w-3.5 mr-1.5" /> Notifications</TabsTrigger>
          <TabsTrigger value="modules"><SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" /> Modules</TabsTrigger>
        </TabsList>

        {/* Appearance */}
        <TabsContent value="appearance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Theme</CardTitle>
              <CardDescription>Choose how LUCIAN CORE looks to you.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3 max-w-md">
                <ThemeBtn active={settings.theme === "light"} onClick={() => save({ theme: "light" }, "Light theme")} icon={Sun} label="Light" />
                <ThemeBtn active={settings.theme === "dark"} onClick={() => save({ theme: "dark" }, "Dark theme")} icon={Moon} label="Dark" />
                <ThemeBtn active={settings.theme === "auto"} onClick={() => save({ theme: "auto" }, "Auto theme")} icon={Monitor} label="Auto" />
              </div>
              <Separator className="my-4" />
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="sidebar">Collapse sidebar</Label>
                  <p className="text-xs text-muted-foreground">Show only icons in the navigation</p>
                </div>
                <Switch id="sidebar" checked={settings.sidebarCollapsed} onCheckedChange={(v) => save({ sidebarCollapsed: v })} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Language */}
        <TabsContent value="language" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Language</CardTitle>
              <CardDescription>Interface language (more languages added regularly).</CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={settings.language} onValueChange={(v) => save({ language: v }, "Language updated")}>
                <SelectTrigger className="max-w-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="es">Español</SelectItem>
                  <SelectItem value="fr">Français</SelectItem>
                  <SelectItem value="de">Deutsch</SelectItem>
                  <SelectItem value="it">Italiano</SelectItem>
                  <SelectItem value="pt">Português</SelectItem>
                  <SelectItem value="ru">Русский</SelectItem>
                  <SelectItem value="zh">中文</SelectItem>
                  <SelectItem value="ja">日本語</SelectItem>
                  <SelectItem value="ko">한국어</SelectItem>
                  <SelectItem value="ar">العربية</SelectItem>
                  <SelectItem value="hi">हिन्दी</SelectItem>
                </SelectContent>
              </Select>
              <Badge variant="outline" className="mt-3 text-[10px]">Currently the UI ships in English. Translation strings can be plugged in.</Badge>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Account */}
        <TabsContent value="account" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile</CardTitle>
              <CardDescription>Update your display name and view account info.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Username</Label>
                  <Input value={user.username} disabled />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Email</Label>
                  <Input value={user.email} disabled />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Display name</Label>
                  <Input defaultValue={user.name || ""} onBlur={(e) => {
                    if (e.target.value !== (user.name || "")) saveName(e.target.value)
                  }} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Role</Label>
                  <Input value={user.role} disabled />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Member since</Label>
                  <Input value={new Date(user.createdAt).toLocaleDateString()} disabled />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Last login</Label>
                  <Input value={user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "—"} disabled />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security */}
        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Change Password</CardTitle>
              <CardDescription>Use a strong password (8+ chars, upper/lower/number).</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={changePassword} className="space-y-3 max-w-md">
                <div className="space-y-1">
                  <Label htmlFor="cur-pw">Current password</Label>
                  <div className="relative">
                    <Input id="cur-pw" type={showPw ? "text" : "password"} value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} required />
                    <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="new-pw">New password</Label>
                  <Input id="new-pw" type={showPw ? "text" : "password"} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                </div>
                <Button type="submit" disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Change password
                </Button>
              </form>
            </CardContent>
          </Card>
          {user.role === "ADMIN" && (
            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardContent className="p-4 flex items-center gap-3">
                <Shield className="h-5 w-5 text-amber-500" />
                <div className="text-sm">
                  <div className="font-medium">Admin account</div>
                  <div className="text-xs text-muted-foreground">Admin credentials are stored as a bcrypt hash in the database. The plaintext password is never persisted or logged.</div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notifications</CardTitle>
              <CardDescription>Control when and how you receive alerts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ToggleRow
                label="In-app notifications"
                desc="Show toasts and inline alerts in the interface"
                checked={settings.notifications}
                onToggle={(v) => save({ notifications: v })}
              />
              <Separator />
              <ToggleRow
                label="Email alerts"
                desc="Receive important updates by email (coming soon)"
                checked={settings.emailAlerts}
                onToggle={(v) => save({ emailAlerts: v })}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Modules */}
        <TabsContent value="modules" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Module Settings</CardTitle>
              <CardDescription>Per-module preferences and visibility.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border p-3 space-y-2">
                <div className="text-sm font-medium">Vector Studio</div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Export default</Label>
                    <Select value={settings.vectorExportFmt} onValueChange={(v) => save({ vectorExportFmt: v })}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="svg">SVG</SelectItem>
                        <SelectItem value="png">PNG</SelectItem>
                        <SelectItem value="pdf">PDF</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Quality</Label>
                    <Select value={settings.vectorQuality} onValueChange={(v) => save({ vectorQuality: v })}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <ToggleRow label="Optimize SVG output" checked={settings.vectorOptimize} onToggle={(v) => save({ vectorOptimize: v })} />
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <div className="text-sm font-medium">Paper Trading</div>
                <div className="space-y-1">
                  <Label className="text-xs">Virtual balance ($)</Label>
                  <Input
                    type="number"
                    defaultValue={settings.tradingBalance}
                    onBlur={(e) => save({ tradingBalance: Number(e.target.value) })}
                    className="h-8 text-xs max-w-40"
                  />
                </div>
                <ToggleRow label="Risk warnings" desc="Show simulation-only disclaimers" checked={settings.tradingRiskWarn} onToggle={(v) => save({ tradingRiskWarn: v })} />
                <ToggleRow label="Auto weekly reset" desc="Reset portfolio every Monday" checked={settings.tradingAutoReset} onToggle={(v) => save({ tradingAutoReset: v })} />
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <div className="text-sm font-medium">News</div>
                <div className="space-y-1">
                  <Label className="text-xs">Default categories</Label>
                  <Input
                    defaultValue={settings.newsCategories}
                    onBlur={(e) => save({ newsCategories: e.target.value })}
                    className="h-8 text-xs"
                    placeholder="crypto,market,local"
                  />
                </div>
              </div>

            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Module Visibility</CardTitle>
              <CardDescription>Show or hide modules from your sidebar</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <ToggleRow label="Core Vector Studio" checked={settings.featureVector} onToggle={(v) => save({ featureVector: v })} />
              <Separator />
              <ToggleRow label="Paper Trading Simulator" checked={settings.featureTrading} onToggle={(v) => save({ featureTrading: v })} />
              <Separator />
              <ToggleRow label="News Intelligence Feed" checked={settings.featureNews} onToggle={(v) => save({ featureNews: v })} />
              <Separator />
              <ToggleRow label="Chess Academy" checked={settings.featureChess} onToggle={(v) => save({ featureChess: v })} />
              <Separator />
              <ToggleRow label="Knowledge Library" checked={settings.featureKnowledge} onToggle={(v) => save({ featureKnowledge: v })} />
              <Separator />
              <ToggleRow label="Personal Workspace" checked={settings.featureWorkspace} onToggle={(v) => save({ featureWorkspace: v })} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )

  async function saveName(name: string) {
    setBusy(true)
    try {
      const r = await fetch("/api/me/name", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      })
      if (r.ok) toast.success("Name updated")
      else toast.error("Failed to update name")
    } finally {
      setBusy(false)
    }
  }
}

function ThemeBtn({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: any; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors ${active ? "border-primary bg-primary/5 text-primary" : "hover:bg-accent"}`}
    >
      <Icon className="h-5 w-5" />
      <span className="text-xs font-medium">{label}</span>
    </button>
  )
}

function ToggleRow({ label, desc, checked, onToggle }: { label: string; desc?: string; checked: boolean; onToggle: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {desc && <div className="text-xs text-muted-foreground">{desc}</div>}
      </div>
      <Switch checked={checked} onCheckedChange={onToggle} />
    </div>
  )
}
