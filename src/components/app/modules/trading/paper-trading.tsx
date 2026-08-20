"use client"

import { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { TrendingUp, TrendingDown, DollarSign, RefreshCw, AlertTriangle, Wallet, Activity, History } from "lucide-react"
import { toast } from "sonner"
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, ReferenceLine,
} from "recharts"

type Symbol = { symbol: string; price: number; changePct24h?: number | null; source?: string }
type Position = { symbol: string; qty: number; price: number; value: number; cost: number; pnl: number }
type Trade = {
  id: string; symbol: string; side: string; quantity: number; price: number;
  total: number; status: string; pnl: number | null; createdAt: string;
}

type Data = {
  symbols: Symbol[]
  positions: Position[]
  cash: number
  positionValue: number
  totalEquity: number
  realizedPnl: number
  unrealizedPnl: number
  history: Trade[]
}

export function PaperTrading() {
  const [data, setData] = useState<Data | null>(null)
  const [symbol, setSymbol] = useState("BTC")
  const [side, setSide] = useState<"BUY" | "SELL">("BUY")
  const [qty, setQty] = useState("0.01")
  const [busy, setBusy] = useState(false)
  const [series, setSeries] = useState<Array<{ t: number; equity: number }>>([])

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/trading", { cache: "no-store" })
      if (r.ok) {
        const d = await r.json()
        setData(d)
        if (d.totalEquity != null) {
          setSeries((s) => {
            const next = [...s, { t: Date.now(), equity: d.totalEquity }]
            return next.slice(-60)
          })
        }
      }
    } catch {}
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [load])

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await fetch("/api/trading/trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, side, quantity: Number(qty) }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || "Order failed")
      toast.success(`${side} ${qty} ${symbol} @ $${j.trade.price}`)
      load()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    if (!confirm("Reset your portfolio? All open positions will be cleared and balance returned to $1,000.")) return
    setBusy(true)
    try {
      await fetch("/api/trading/trade", { method: "DELETE" })
      await fetch("/api/trading/reset", { method: "POST" })
      setSeries([])
      toast.success("Portfolio reset to $1,000")
      load()
    } finally {
      setBusy(false)
    }
  }

  const currentPrice = data?.symbols.find((s) => s.symbol === symbol)?.price || 0
  const estTotal = currentPrice * Number(qty || 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Trading — Paper Mode</h2>
          <p className="text-sm text-muted-foreground">Virtual balance on REAL live crypto prices (Binance). Real-money mode arrives with broker connections.</p>
        </div>
        <Button variant="outline" size="sm" onClick={reset} disabled={busy}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Weekly Reset
        </Button>
      </div>

      <Alert variant="default" className="border-amber-500/40 bg-amber-500/5">
        <AlertTriangle className="h-4 w-4 text-amber-500" />
        <AlertTitle>Paper mode — virtual money, real prices</AlertTitle>
        <AlertDescription>
          The balance is virtual and no brokerage is connected, but crypto prices are LIVE from
          Binance (badged &quot;live&quot;). Stock symbols are simulated and badged accordingly. A
          server-side risk engine limits per-trade size, concentration, and daily losses — for
          you and the Economic Agent alike.
        </AlertDescription>
      </Alert>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Equity" value={`$${(data?.totalEquity || 0).toFixed(2)}`} icon={Wallet} tone="primary" />
        <StatCard label="Cash" value={`$${(data?.cash || 0).toFixed(2)}`} icon={DollarSign} tone="neutral" />
        <StatCard label="Unrealized P/L" value={`${(data?.unrealizedPnl || 0) >= 0 ? "+" : ""}$${(data?.unrealizedPnl || 0).toFixed(2)}`} icon={(data?.unrealizedPnl || 0) >= 0 ? TrendingUp : TrendingDown} tone={(data?.unrealizedPnl || 0) >= 0 ? "pos" : "neg"} />
        <StatCard label="Realized P/L" value={`${(data?.realizedPnl || 0) >= 0 ? "+" : ""}$${(data?.realizedPnl || 0).toFixed(2)}`} icon={(data?.realizedPnl || 0) >= 0 ? TrendingUp : TrendingDown} tone={(data?.realizedPnl || 0) >= 0 ? "pos" : "neg"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Equity Curve</CardTitle>
            <CardDescription>Live (updates every 5s)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <defs>
                    <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="t" tickFormatter={(t) => new Date(t).toLocaleTimeString().slice(0, 5)} stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6, fontSize: 12 }}
                    labelFormatter={(t) => new Date(Number(t)).toLocaleTimeString()}
                    formatter={(v: any) => [`$${Number(v).toFixed(2)}`, "Equity"]}
                  />
                  <Area type="monotone" dataKey="equity" stroke="hsl(var(--primary))" fill="url(#eq)" strokeWidth={2} />
                  <ReferenceLine y={1000} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" label={{ value: "Start ($1k)", fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Order Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Place Order</CardTitle>
            <CardDescription>Market order at live price (paper account)</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={placeOrder} className="space-y-4">
              <div className="space-y-2">
                <Label>Symbol</Label>
                <Select value={symbol} onValueChange={setSymbol}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(data?.symbols || []).map((s) => (
                      <SelectItem key={s.symbol} value={s.symbol}>
                        <span className="font-mono">{s.symbol}</span>
                        <span className="ml-2 text-muted-foreground">${s.price}</span>
                        {s.changePct24h != null && (
                          <span className={`ml-1.5 text-[10px] ${s.changePct24h >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                            {s.changePct24h >= 0 ? "+" : ""}{s.changePct24h.toFixed(1)}%
                          </span>
                        )}
                        <span className={`ml-1.5 text-[9px] uppercase ${s.source === "live" ? "text-emerald-500" : "text-zinc-400"}`}>
                          {s.source ?? ""}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant={side === "BUY" ? "default" : "outline"} onClick={() => setSide("BUY")} className={side === "BUY" ? "bg-emerald-600 hover:bg-emerald-700" : ""}>
                  BUY
                </Button>
                <Button type="button" variant={side === "SELL" ? "default" : "outline"} onClick={() => setSide("SELL")} className={side === "SELL" ? "bg-rose-600 hover:bg-rose-700" : ""}>
                  SELL
                </Button>
              </div>

              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input type="number" step="any" min="0" value={qty} onChange={(e) => setQty(e.target.value)} required />
              </div>

              <div className="rounded-lg border p-3 space-y-1 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Price</span><span className="font-mono">${currentPrice.toFixed(4)}</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span>Est. Total</span><span className="font-mono">${estTotal.toFixed(2)}</span>
                </div>
              </div>

              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Placing…" : `${side} ${qty} ${symbol}`}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Positions & History */}
      <Tabs defaultValue="positions">
        <TabsList>
          <TabsTrigger value="positions">Open Positions</TabsTrigger>
          <TabsTrigger value="history">Trade History</TabsTrigger>
        </TabsList>
        <TabsContent value="positions">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Activity className="h-4 w-4" /> Open Positions</CardTitle>
            </CardHeader>
            <CardContent>
              {!data?.positions?.length ? (
                <p className="text-sm text-muted-foreground text-center py-6">No open positions</p>
              ) : (
                <ScrollArea className="max-h-96">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground border-b">
                      <tr>
                        <th className="text-left py-2 font-medium">Symbol</th>
                        <th className="text-right py-2 font-medium">Qty</th>
                        <th className="text-right py-2 font-medium">Avg Cost</th>
                        <th className="text-right py-2 font-medium">Price</th>
                        <th className="text-right py-2 font-medium">Value</th>
                        <th className="text-right py-2 font-medium">P/L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.positions.map((p) => (
                        <tr key={p.symbol} className="border-b last:border-0 hover:bg-accent/30">
                          <td className="py-2 font-mono font-medium">{p.symbol}</td>
                          <td className="py-2 text-right">{p.qty}</td>
                          <td className="py-2 text-right font-mono">${p.cost.toFixed(2)}</td>
                          <td className="py-2 text-right font-mono">${p.price.toFixed(4)}</td>
                          <td className="py-2 text-right font-mono">${p.value.toFixed(2)}</td>
                          <td className={`py-2 text-right font-mono ${p.pnl >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                            {p.pnl >= 0 ? "+" : ""}{p.pnl.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><History className="h-4 w-4" /> Trade History</CardTitle>
            </CardHeader>
            <CardContent>
              {!data?.history?.length ? (
                <p className="text-sm text-muted-foreground text-center py-6">No trades yet</p>
              ) : (
                <ScrollArea className="max-h-96">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground border-b">
                      <tr>
                        <th className="text-left py-2 font-medium">Date</th>
                        <th className="text-left py-2 font-medium">Side</th>
                        <th className="text-left py-2 font-medium">Symbol</th>
                        <th className="text-right py-2 font-medium">Qty</th>
                        <th className="text-right py-2 font-medium">Price</th>
                        <th className="text-right py-2 font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.history.map((t) => (
                        <tr key={t.id} className="border-b last:border-0 hover:bg-accent/30">
                          <td className="py-2 text-xs text-muted-foreground">{new Date(t.createdAt).toLocaleString()}</td>
                          <td className="py-2">
                            <Badge variant="outline" className={t.side === "BUY" ? "text-emerald-600 border-emerald-500/40" : "text-rose-600 border-rose-500/40"}>
                              {t.side}
                            </Badge>
                          </td>
                          <td className="py-2 font-mono">{t.symbol}</td>
                          <td className="py-2 text-right">{t.quantity}</td>
                          <td className="py-2 text-right font-mono">${t.price.toFixed(4)}</td>
                          <td className="py-2 text-right font-mono">${t.total.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function StatCard({ label, value, icon: Icon, tone }: { label: string; value: string; icon: any; tone: "primary" | "neutral" | "pos" | "neg" }) {
  const colorMap = {
    primary: "text-primary",
    neutral: "text-muted-foreground",
    pos: "text-emerald-600",
    neg: "text-rose-600",
  }
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{label}</span>
          <Icon className={`h-4 w-4 ${colorMap[tone]}`} />
        </div>
        <div className={`text-xl font-bold mt-1 ${colorMap[tone]}`}>{value}</div>
      </CardContent>
    </Card>
  )
}
