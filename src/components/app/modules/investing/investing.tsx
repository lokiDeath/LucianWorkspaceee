"use client"

// Investing module (blueprint §37) — thesis-driven positions with
// invalidation conditions, separate from short-term trading. Live prices
// where real data exists (crypto via Binance); honest "no live price"
// labels elsewhere.

import { useCallback, useEffect, useState } from "react"
import { LineChart, Plus, Trash2, Pencil } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { toast } from "sonner"

interface Investment {
  id: string
  symbol: string
  name: string
  quantity: number
  avgCost: number
  status: string
  thesis: string
  horizon: string
  invalidation: string
  price: number | null
  priceSource: string | null
  value: number | null
  pnl: number | null
}

const STATUS_COLORS: Record<string, string> = {
  WATCHING: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  HOLDING: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  EXITED: "bg-zinc-500/15 text-zinc-500",
}

export function Investing() {
  const [investments, setInvestments] = useState<Investment[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Investment | null>(null)
  const [form, setForm] = useState<Record<string, string>>({
    symbol: "", name: "", quantity: "", avgCost: "",
    thesis: "", horizon: "", invalidation: "",
  })

  const refresh = useCallback(async () => {
    const res = await fetch("/api/investments")
    if (res.ok) setInvestments((await res.json()).investments)
  }, [])

  useEffect(() => {
    refresh()
    const iv = setInterval(refresh, 30000)
    return () => clearInterval(iv)
  }, [refresh])

  const openNew = () => {
    setEditing(null)
    setForm({ symbol: "", name: "", quantity: "", avgCost: "", thesis: "", horizon: "", invalidation: "" })
    setDialogOpen(true)
  }

  const openEdit = (inv: Investment) => {
    setEditing(inv)
    setForm({
      symbol: inv.symbol, name: inv.name,
      quantity: String(inv.quantity || ""), avgCost: String(inv.avgCost || ""),
      thesis: inv.thesis, horizon: inv.horizon, invalidation: inv.invalidation,
    })
    setDialogOpen(true)
  }

  const save = async () => {
    if (!form.symbol.trim()) { toast.error("Symbol required"); return }
    const payload = {
      ...(editing ? { id: editing.id } : {}),
      symbol: form.symbol, name: form.name,
      quantity: Number(form.quantity) || 0,
      avgCost: Number(form.avgCost) || 0,
      thesis: form.thesis, horizon: form.horizon, invalidation: form.invalidation,
      status: (Number(form.quantity) || 0) > 0 ? "HOLDING" : "WATCHING",
    }
    await fetch("/api/investments", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
    setDialogOpen(false)
    refresh()
    toast.success(editing ? "Investment updated" : "Investment added")
  }

  const remove = async (id: string) => {
    await fetch(`/api/investments?id=${id}`, { method: "DELETE" })
    refresh()
  }

  const totalValue = investments.reduce((s, i) => s + (i.value ?? 0), 0)
  const totalPnl = investments.reduce((s, i) => s + (i.pnl ?? 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <LineChart className="h-6 w-6" /> Investing
          </h2>
          <p className="text-sm text-muted-foreground">
            Long-term thesis-driven positions. Every holding records WHY you bought and what invalidates the thesis.
          </p>
        </div>
        <Button size="sm" onClick={openNew}><Plus className="mr-1 h-4 w-4" /> Add Position</Button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card><CardContent className="p-4">
          <p className="text-[10px] uppercase text-muted-foreground">Portfolio Value (live-priced)</p>
          <p className="text-xl font-bold">${totalValue.toFixed(2)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-[10px] uppercase text-muted-foreground">Unrealized P/L</p>
          <p className={`text-xl font-bold ${totalPnl >= 0 ? "text-emerald-600" : "text-red-500"}`}>
            {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)}
          </p>
        </CardContent></Card>
      </div>

      <InvestmentList investments={investments} onEdit={openEdit} onRemove={remove} />
      <InvestmentDialog
        open={dialogOpen} onOpenChange={setDialogOpen}
        form={form} setForm={setForm} editing={!!editing} onSave={save}
      />
    </div>
  )
}

function InvestmentList({
  investments, onEdit, onRemove,
}: {
  investments: Investment[]
  onEdit: (inv: Investment) => void
  onRemove: (id: string) => void
}) {
  if (investments.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No positions yet. Add a watchlist entry or holding — with its thesis,
          horizon, and the conditions that would invalidate it.
        </CardContent>
      </Card>
    )
  }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {investments.map((inv) => (
        <Card key={inv.id}>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="font-mono text-sm">{inv.symbol}</CardTitle>
                {inv.name && <CardDescription className="text-xs">{inv.name}</CardDescription>}
              </div>
              <div className="flex items-center gap-1.5">
                <Badge className={`text-[10px] ${STATUS_COLORS[inv.status] ?? ""}`} variant="secondary">{inv.status}</Badge>
                {inv.priceSource === "live" && <Badge variant="outline" className="text-[9px] text-emerald-500">live</Badge>}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-md bg-muted p-1.5">
                <p className="text-[9px] uppercase text-muted-foreground">Price</p>
                <p className="font-semibold">{inv.price !== null ? `$${inv.price}` : "no live price"}</p>
              </div>
              <div className="rounded-md bg-muted p-1.5">
                <p className="text-[9px] uppercase text-muted-foreground">Qty / Avg</p>
                <p className="font-semibold">{inv.quantity} @ ${inv.avgCost}</p>
              </div>
              <div className="rounded-md bg-muted p-1.5">
                <p className="text-[9px] uppercase text-muted-foreground">P/L</p>
                <p className={`font-semibold ${(inv.pnl ?? 0) >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                  {inv.pnl !== null ? `${inv.pnl >= 0 ? "+" : ""}$${inv.pnl.toFixed(2)}` : "—"}
                </p>
              </div>
            </div>
            {inv.thesis && (
              <p className="text-[11px] text-muted-foreground"><strong className="text-foreground">Thesis:</strong> {inv.thesis}</p>
            )}
            {inv.invalidation && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400"><strong>Invalidated if:</strong> {inv.invalidation}</p>
            )}
            <div className="flex justify-end gap-1">
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEdit(inv)} title="Edit">
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => onRemove(inv.id)} title="Delete">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function InvestmentDialog({
  open, onOpenChange, form, setForm, editing, onSave,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  form: Record<string, string>
  setForm: (f: Record<string, string>) => void
  editing: boolean
  onSave: () => void
}) {
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Position" : "Add Position"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Symbol</Label>
              <Input value={form.symbol} onChange={set("symbol")} placeholder="BTC" className="h-8 font-mono text-xs" disabled={editing} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Name (optional)</Label>
              <Input value={form.name} onChange={set("name")} placeholder="Bitcoin" className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Quantity (0 = watchlist)</Label>
              <Input value={form.quantity} onChange={set("quantity")} placeholder="0.05" className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Avg cost ($)</Label>
              <Input value={form.avgCost} onChange={set("avgCost")} placeholder="60000" className="h-8 text-xs" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Thesis — why this position?</Label>
            <Textarea value={form.thesis} onChange={set("thesis")} className="min-h-16 text-xs" placeholder="Why purchased, expected outcome..." />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Horizon</Label>
              <Input value={form.horizon} onChange={set("horizon")} placeholder="2-5 years" className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Invalidation condition</Label>
              <Input value={form.invalidation} onChange={set("invalidation")} placeholder="Falls below $40k..." className="h-8 text-xs" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSave}>{editing ? "Save" : "Add"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
