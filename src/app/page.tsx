"use client"

import { useState } from "react"
import { useAuth } from "@/components/app/use-auth"
import { AuthScreen } from "@/components/app/auth/auth-screen"
import { AppShell, type View } from "@/components/app/shell/app-shell"
import { Dashboard } from "@/components/app/dashboard/dashboard"
import { DevWorkspaceModule } from "@/components/app/modules/devspace/dev-workspace"
import { EconomicAgent } from "@/components/app/modules/agent/economic-agent"
import { EconomyHub } from "@/components/app/modules/economy/economy-hub"
import { Treasury } from "@/components/app/modules/treasury/treasury"
import { Investing } from "@/components/app/modules/investing/investing"
import { BrowserModule } from "@/components/app/modules/browser/browser-module"
import { VectorStudio } from "@/components/app/modules/vector/vector-studio"
import { PaperTrading } from "@/components/app/modules/trading/paper-trading"
import { NewsIntelligence } from "@/components/app/modules/news/news-intelligence"
import { ChessAcademy } from "@/components/app/modules/chess/chess-academy"
import { KnowledgeLibrary } from "@/components/app/modules/knowledge/knowledge-library"
import { PersonalWorkspace } from "@/components/app/modules/workspace/personal-workspace"
import { AdminDashboard } from "@/components/app/admin/admin-dashboard"
import { Settings } from "@/components/app/settings/settings"
import { Loader2 } from "lucide-react"

export default function Home() {
  const { user, settings, loading } = useAuth()
  const [view, setView] = useState<View>("dashboard")

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading LUCIAN WORKSPACE…</p>
        </div>
      </div>
    )
  }

  if (!user || !settings) {
    return <AuthScreen />
  }

  if (user.status !== "ACTIVE") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <h2 className="text-xl font-bold mb-2">Account disabled</h2>
          <p className="text-sm text-muted-foreground">Your account has been disabled. Contact an administrator.</p>
        </div>
      </div>
    )
  }

  return (
    <AppShell view={view} setView={setView}>
      {view === "dashboard" && <Dashboard setView={setView} />}
      {view === "agent" && <EconomicAgent />}
      {view === "devspace" && <DevWorkspaceModule />}
      {view === "economy" && <EconomyHub />}
      {view === "treasury" && <Treasury />}
      {view === "investing" && <Investing />}
      {view === "browser" && <BrowserModule />}
      {view === "vector" && <VectorStudio />}
      {view === "trading" && <PaperTrading />}
      {view === "news" && <NewsIntelligence />}
      {view === "chess" && <ChessAcademy />}
      {view === "knowledge" && <KnowledgeLibrary />}
      {view === "workspace" && <PersonalWorkspace />}
      {view === "settings" && <Settings />}
      {view === "admin" && user.role === "ADMIN" && <AdminDashboard />}
    </AppShell>
  )
}
