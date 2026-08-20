"use client"

import { useState, useEffect } from "react"
import {
  LayoutDashboard, Image as ImageIcon, TrendingUp, Newspaper,
  Crown, BookOpen, NotebookPen, Settings, Shield, LogOut, ChevronLeft, ChevronRight,
  Bell, Search, Menu, X, User as UserIcon, Activity, Code2, Bot, Briefcase, Landmark, LineChart, Globe,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { useAuth, type UserSettings } from "../use-auth"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

export type View =
  | "dashboard" | "agent" | "devspace" | "economy" | "treasury" | "investing" | "browser" | "vector" | "trading" | "news" | "translator"
  | "chess" | "knowledge" | "workspace" | "settings" | "admin"

const NAV_ITEMS: Array<{ key: View; label: string; icon: any; featureKey?: keyof UserSettings; adminOnly?: boolean }> = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "agent", label: "Economic Agent", icon: Bot },
  { key: "devspace", label: "Dev Workspace", icon: Code2 },
  { key: "economy", label: "Economy Hub", icon: Briefcase },
  { key: "treasury", label: "Treasury", icon: Landmark },
  { key: "investing", label: "Investing", icon: LineChart },
  { key: "browser", label: "Browser", icon: Globe },
  { key: "vector", label: "Vector Studio", icon: ImageIcon, featureKey: "featureVector" },
  { key: "trading", label: "Paper Trading", icon: TrendingUp, featureKey: "featureTrading" },
  { key: "news", label: "News Feed", icon: Newspaper, featureKey: "featureNews" },
  { key: "chess", label: "Chess Academy", icon: Crown, featureKey: "featureChess" },
  { key: "knowledge", label: "Knowledge Library", icon: BookOpen, featureKey: "featureKnowledge" },
  { key: "workspace", label: "Workspace", icon: NotebookPen, featureKey: "featureWorkspace" },
  { key: "settings", label: "Settings", icon: Settings },
  { key: "admin", label: "Admin", icon: Shield, adminOnly: true },
]

export function AppShell({
  view, setView, children,
}: {
  view: View
  setView: (v: View) => void
  children: React.ReactNode
}) {
  const { user, settings, signOut, updateSettings } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (settings?.theme === "dark") {
      document.documentElement.classList.add("dark")
    } else if (settings?.theme === "light") {
      document.documentElement.classList.remove("dark")
    } else {
      // auto
      const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches
      document.documentElement.classList.toggle("dark", isDark)
    }
  }, [settings?.theme])

  if (!user || !settings) return null

  const items = NAV_ITEMS.filter((i) => {
    if (i.adminOnly && user.role !== "ADMIN") return false
    if (i.featureKey && settings[i.featureKey] === false) return false
    return true
  })

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 px-4 border-b">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Shield className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-bold tracking-tight truncate">LUCIAN WORKSPACE</div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-widest">Economic OS</div>
        </div>
      </div>

      <ScrollArea className="flex-1 px-2">
        <nav className="space-y-0.5 py-3">
          {items.map((item) => {
            const Icon = item.icon
            const active = view === item.key
            return (
              <button
                key={item.key}
                onClick={() => {
                  setView(item.key)
                  setMobileOpen(false)
                }}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.adminOnly && (
                  <Badge variant="secondary" className="ml-auto h-5 px-1.5 text-[10px]">ADMIN</Badge>
                )}
              </button>
            )
          })}
        </nav>
      </ScrollArea>

      <div className="border-t p-3 space-y-2">
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-accent/50 transition-colors">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
              {(user.name || user.username).slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{user.name || user.username}</div>
            <div className="text-[11px] text-muted-foreground truncate">{user.email}</div>
          </div>
          {user.role === "ADMIN" && (
            <Badge variant="outline" className="h-5 px-1.5 text-[10px] border-amber-500/40 text-amber-600">
              ADMIN
            </Badge>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-muted-foreground hover:text-foreground"
          onClick={async () => {
            await signOut()
            toast.success("Signed out")
          }}
        >
          <LogOut className="h-4 w-4 mr-2" />
          Sign out
        </Button>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen w-full bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden md:flex shrink-0 border-r bg-sidebar/40 backdrop-blur-sm transition-all duration-200",
          settings.sidebarCollapsed ? "w-16" : "w-64"
        )}
      >
        {settings.sidebarCollapsed ? (
          <div className="flex w-full flex-col items-center py-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground mb-3">
              <Shield className="h-5 w-5" />
            </div>
            <nav className="flex flex-col items-center gap-1 flex-1">
              {items.map((item) => {
                const Icon = item.icon
                const active = view === item.key
                return (
                  <button
                    key={item.key}
                    onClick={() => setView(item.key)}
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
                      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
                    )}
                    title={item.label}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                )
              })}
            </nav>
            <button
              onClick={() => updateSettings({ sidebarCollapsed: false })}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"
              title="Expand"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            {SidebarContent}
            <button
              onClick={() => updateSettings({ sidebarCollapsed: true })}
              className="absolute left-64 top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 hidden md:flex h-7 w-7 items-center justify-center rounded-full bg-background border shadow-sm hover:bg-accent"
              title="Collapse"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        )}
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          {SidebarContent}
        </SheetContent>
      </Sheet>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b bg-background/80 backdrop-blur-sm flex items-center gap-3 px-4 md:px-6 sticky top-0 z-20">
          <button
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-1.5 rounded-md hover:bg-accent"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h2 className="font-semibold text-sm md:text-base capitalize truncate">
            {view === "dashboard" ? "Dashboard" : view.replace(/-/g, " ")}
          </h2>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => toast.info("No new notifications")}>
              <Bell className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setView("settings")}>
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <main className={cn("flex-1", view === "devspace" ? "overflow-hidden" : "overflow-y-auto")}>
          {view === "devspace" ? (
            <div className="h-full w-full">{children}</div>
          ) : (
            <div className="container mx-auto px-4 md:px-6 py-6 max-w-7xl">{children}</div>
          )}
        </main>
      </div>
    </div>
  )
}
