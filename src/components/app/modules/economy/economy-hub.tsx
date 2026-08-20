"use client"

// Economy Hub — Opportunity pipeline + Businesses (blueprint §23-26, 57-59).
// Used manually by the owner; the Economic Agent gets tools for the same
// data via /api/opportunities and /api/businesses.

import { useCallback, useEffect, useState } from "react"
import { Lightbulb, Briefcase, Plus, Trash2, DollarSign, TrendingUp, TrendingDown } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"

interface Opportunity {
  id: string
  name: string
  description: string
  score: number
  stage: string
  source: string
  recommendation: string
}

interface BusinessRow {
  id: string
  name: string
  description: string
  status: string
  budget: number
  revenue: number
  expenses: number
  profit: number
}

const STAGE_COLORS: Record<string, string> = {
  DISCOVERED: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300",
  RESEARCHING: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  SHORTLISTED: "bg-violet-500/15 text-violet-600 dark:text-violet-300",
  TESTING: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  APPROVED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  BUILDING: "bg-blue-500/15 text-blue-600 dark:text-blue-300",
  LAUNCHED: "bg-teal-500/15 text-teal-600 dark:text-teal-300",
  OPERATING: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  PROFITABLE: "bg-green-500/20 text-green-600 dark:text-green-300",
  FAILED: "bg-red-500/15 text-red-600 dark:text-red-300",
  PAUSED: "bg-zinc-500/15 text-zinc-500",
  REJECTED: "bg-red-500/10 text-red-500",
}

export function EconomyHub() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [stages, setStages] = useState<string[]>([])
  const [businesses, setBusinesses] = useState<BusinessRow[]>([])
  const [newOpp, setNewOpp] = useState("")
  const [newBiz, setNewBiz] = useState("")

  const refresh = useCallback(async () => {
    const [oRes, bRes] = await Promise.all([
      fetch("/api/opportunities").catch(() => null),
      fetch("/api/businesses").catch(() => null),
    ])
    if (oRes?.ok) {
      const d = await oRes.json()
      setOpportunities(d.opportunities)
      setStages(d.stages)
    }
    if (bRes?.ok) setBusinesses((await bRes.json()).businesses)
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const addOpportunity = async () => {
    if (!newOpp.trim()) return
    await fetch("/api/opportunities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newOpp }),
    })
    setNewOpp("")
    refresh()
    toast.success("Opportunity added")
  }

  const setStage = async (id: string, stage: string) => {
    await fetch("/api/opportunities", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, stage }),
    })
    refresh()
  }

  const removeOpportunity = async (id: string) => {
    await fetch(`/api/opportunities?id=${id}`, { method: "DELETE" })
    refresh()
  }

  const addBusiness = async () => {
    if (!newBiz.trim()) return
    await fetch("/api/businesses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newBiz }),
    })
    setNewBiz("")
    refresh()
    toast.success("Business created")
  }

  const addEntry = async (id: string, type: "REVENUE" | "EXPENSE") => {
    const raw = prompt(`${type === "REVENUE" ? "Revenue" : "Expense"} amount ($):`)
    const amount = Number(raw)
    if (!raw || isNaN(amount) || amount <= 0) return
    const note = prompt("Note (optional):") ?? ""
    await fetch("/api/businesses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, entry: { type, amount, note } }),
    })
    refresh()
  }

  return (
    <Tabs defaultValue="opportunities" className="space-y-4">
      <TabsList>
        <TabsTrigger value="opportunities" className="gap-1.5"><Lightbulb className="h-3.5 w-3.5" /> Opportunities</TabsTrigger>
        <TabsTrigger value="businesses" className="gap-1.5"><Briefcase className="h-3.5 w-3.5" /> Businesses</TabsTrigger>
      </TabsList>
      <TabsContent value="opportunities" className="space-y-3">
        <div className="flex gap-2">
          <Input value={newOpp} onChange={(e) => setNewOpp(e.target.value)} placeholder="New opportunity name..." className="h-9" onKeyDown={(e) => e.key === "Enter" && addOpportunity()} />
          <Button onClick={addOpportunity} size="sm" className="h-9"><Plus className="mr-1 h-4 w-4" /> Add</Button>
        </div>
        <OpportunityList
          opportunities={opportunities}
          stages={stages}
          onStage={setStage}
          onRemove={removeOpportunity}
        />
      </TabsContent>
      <TabsContent value="businesses" className="space-y-3">
        <div className="flex gap-2">
          <Input value={newBiz} onChange={(e) => setNewBiz(e.target.value)} placeholder="New business name..." className="h-9" onKeyDown={(e) => e.key === "Enter" && addBusiness()} />
          <Button onClick={addBusiness} size="sm" className="h-9"><Plus className="mr-1 h-4 w-4" /> Create</Button>
        </div>
        <BusinessList businesses={businesses} onEntry={addEntry} />
      </TabsContent>
    </Tabs>
  )
}

function OpportunityList({
  opportunities, stages, onStage, onRemove,
}: {
  opportunities: Opportunity[]
  stages: string[]
  onStage: (id: string, stage: string) => void
  onRemove: (id: string) => void
}) {
  if (opportunities.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No opportunities yet. Add one above, or ask the Economic Agent to
          research business ideas — it can save reports here.
        </CardContent>
      </Card>
    )
  }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {opportunities.map((o) => (
        <Card key={o.id}>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-2">
              <CardTitle className="text-sm">{o.name}</CardTitle>
              <div className="flex items-center gap-1.5">
                {o.score > 0 && <Badge variant="outline" className="text-[10px]">{o.score}/100</Badge>}
                <Badge className={`text-[10px] ${STAGE_COLORS[o.stage] ?? ""}`} variant="secondary">{o.stage}</Badge>
              </div>
            </div>
            {o.description && <CardDescription className="line-clamp-2 text-xs">{o.description}</CardDescription>}
          </CardHeader>
          <CardContent className="flex items-center gap-2 pt-0">
            <select
              value={o.stage}
              onChange={(e) => onStage(o.id, e.target.value)}
              className="h-7 flex-1 rounded-md border bg-background px-2 text-xs"
            >
              {stages.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {o.source === "agent" && <Badge variant="outline" className="text-[9px]">agent</Badge>}
            <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => onRemove(o.id)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function BusinessList({
  businesses, onEntry,
}: {
  businesses: BusinessRow[]
  onEntry: (id: string, type: "REVENUE" | "EXPENSE") => void
}) {
  if (businesses.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No businesses yet. Create one above — track real revenue and expenses,
          link a Dev Workspace project, and let the agent monitor performance.
        </CardContent>
      </Card>
    )
  }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {businesses.map((b) => (
        <Card key={b.id}>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-2">
              <CardTitle className="text-sm">{b.name}</CardTitle>
              <Badge variant="secondary" className="text-[10px]">{b.status}</Badge>
            </div>
            {b.description && <CardDescription className="line-clamp-1 text-xs">{b.description}</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md bg-emerald-500/10 p-1.5">
                <p className="text-[9px] uppercase text-muted-foreground">Revenue</p>
                <p className="text-xs font-semibold text-emerald-600">${b.revenue.toFixed(2)}</p>
              </div>
              <div className="rounded-md bg-red-500/10 p-1.5">
                <p className="text-[9px] uppercase text-muted-foreground">Expenses</p>
                <p className="text-xs font-semibold text-red-500">${b.expenses.toFixed(2)}</p>
              </div>
              <div className="rounded-md bg-muted p-1.5">
                <p className="text-[9px] uppercase text-muted-foreground">Profit</p>
                <p className={`text-xs font-semibold ${b.profit >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                  ${b.profit.toFixed(2)}
                </p>
              </div>
            </div>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-7 flex-1 gap-1 text-[11px]" onClick={() => onEntry(b.id, "REVENUE")}>
                <TrendingUp className="h-3 w-3" /> + Revenue
              </Button>
              <Button size="sm" variant="outline" className="h-7 flex-1 gap-1 text-[11px]" onClick={() => onEntry(b.id, "EXPENSE")}>
                <TrendingDown className="h-3 w-3" /> + Expense
              </Button>
            </div>
            {b.budget > 0 && (
              <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <DollarSign className="h-3 w-3" /> Budget: ${b.budget.toFixed(2)}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
