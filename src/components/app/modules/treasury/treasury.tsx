"use client"

// LUCIAN Treasury — connected accounts, Agent Capital pools, transaction
// history (blueprint §40-45). Honest by design: unconnected accounts show
// "Setup Required" instead of fake balances; funding providers arrive in a
// later integration phase.

import { useCallback, useEffect, useState } from "react"
import { Landmark, Plus, Trash2, Bot, Wallet, AlertTriangle } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { toast } from "sonner"

interface Account {
  id: string
  name: string
  kind: string
  provider: string
  status: string
  balance: number | null
  currency: string
}

interface Allocation {
  id: string
  pool: string
  amount: number
  spent: number
}

interface Txn {
  id: string
  actor: string
  type: string
  pool: string | null
  amount: number
  reason: string
  createdAt: string
}

export function Treasury() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [allocations, setAllocations] = useState<Allocation[]>([])
  const [transactions, setTransactions] = useState<Txn[]>([])
  const [pools, setPools] = useState<string[]>([])
  const [kinds, setKinds] = useState<string[]>([])
  const [agentTotal, setAgentTotal] = useState(0)
  const [newName, setNewName] = useState("")
  const [newKind, setNewKind] = useState("bank")

  const refresh = useCallback(async () => {
    const res = await fetch("/api/treasury")
    if (!res.ok) return
    const d = await res.json()
    setAccounts(d.accounts)
    setAllocations(d.allocations)
    setTransactions(d.transactions)
    setPools(d.pools)
    setKinds(d.accountKinds)
    setAgentTotal(d.agentCapitalTotal)
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const addAccount = async () => {
    if (!newName.trim()) return
    await fetch("/api/treasury", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_account", name: newName, kind: newKind }),
    })
    setNewName("")
    refresh()
    toast.success("Account added — provider connection comes in the funding phase")
  }

  const removeAccount = async (id: string) => {
    await fetch(`/api/treasury?accountId=${id}`, { method: "DELETE" })
    refresh()
  }

  const setPool = async (pool: string) => {
    const current = allocations.find((a) => a.pool === pool)?.amount ?? 0
    const raw = prompt(`Agent Capital for "${pool}" pool ($):`, String(current))
    const amount = Number(raw)
    if (raw === null || isNaN(amount) || amount < 0) return
    await fetch("/api/treasury", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "allocate", pool, amount }),
    })
    refresh()
    toast.success(`${pool} pool set to $${amount}`)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Landmark className="h-6 w-6" /> Treasury
        </h2>
        <p className="text-sm text-muted-foreground">
          Connected money sources and Economic Agent capital — LUCIAN is the control layer, funds stay with real providers.
        </p>
      </div>

      <Alert className="border-amber-500/40 bg-amber-500/5">
        <AlertTriangle className="h-4 w-4 text-amber-500" />
        <AlertTitle>Funding providers not yet connected</AlertTitle>
        <AlertDescription>
          Card, bank, and crypto funding integrations arrive in the provider phase. Until then,
          accounts show &quot;Setup Required&quot; and balances stay empty — nothing here is faked.
          Agent Capital pools below are internal budget limits that already gate agent spending.
        </AlertDescription>
      </Alert>

      <AgentCapitalSection pools={pools} allocations={allocations} total={agentTotal} onSet={setPool} />
      <AccountsSection
        accounts={accounts} kinds={kinds}
        newName={newName} setNewName={setNewName}
        newKind={newKind} setNewKind={setNewKind}
        onAdd={addAccount} onRemove={removeAccount}
      />
      <TransactionsSection transactions={transactions} />
    </div>
  )
}

function AgentCapitalSection({
  pools, allocations, total, onSet,
}: {
  pools: string[]
  allocations: Allocation[]
  total: number
  onSet: (pool: string) => void
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4" /> Economic Agent Capital
            </CardTitle>
            <CardDescription className="text-xs">
              Budget pools the agent may spend within — enforced server-side, never exceeded.
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-sm font-semibold">${total.toFixed(2)}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {pools.map((pool) => {
            const alloc = allocations.find((a) => a.pool === pool)
            return (
              <button
                key={pool}
                onClick={() => onSet(pool)}
                className="rounded-lg border p-3 text-left transition-colors hover:border-primary/40"
              >
                <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{pool}</p>
                <p className="mt-1 text-sm font-bold">${(alloc?.amount ?? 0).toFixed(2)}</p>
                {alloc && alloc.spent > 0 && (
                  <p className="text-[10px] text-muted-foreground">spent: ${alloc.spent.toFixed(2)}</p>
                )}
                <p className="mt-0.5 text-[9px] text-muted-foreground">click to set</p>
              </button>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

function AccountsSection({
  accounts, kinds, newName, setNewName, newKind, setNewKind, onAdd, onRemove,
}: {
  accounts: Account[]
  kinds: string[]
  newName: string
  setNewName: (v: string) => void
  newKind: string
  setNewKind: (v: string) => void
  onAdd: () => void
  onRemove: (id: string) => void
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Wallet className="h-4 w-4" /> Connected Accounts
        </CardTitle>
        <CardDescription className="text-xs">
          Register the accounts you plan to connect. Real provider connections light these up later.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Account name (e.g. Main Bank)"
            className="h-9"
            onKeyDown={(e) => e.key === "Enter" && onAdd()}
          />
          <select
            value={newKind}
            onChange={(e) => setNewKind(e.target.value)}
            className="h-9 rounded-md border bg-background px-2 text-xs"
          >
            {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <Button size="sm" className="h-9" onClick={onAdd}><Plus className="mr-1 h-4 w-4" /> Add</Button>
        </div>
        {accounts.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">No accounts registered yet.</p>
        ) : (
          <div className="space-y-1.5">
            {accounts.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-md border px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.name}</p>
                  <p className="text-[10px] uppercase text-muted-foreground">{a.kind}</p>
                </div>
                {a.status === "CONNECTED" && a.balance !== null ? (
                  <Badge variant="outline" className="border-emerald-500/40 text-emerald-600">
                    ${a.balance.toFixed(2)} {a.currency}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] text-amber-600">Setup Required</Badge>
                )}
                <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => onRemove(a.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function TransactionsSection({ transactions }: { transactions: Txn[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Transaction History</CardTitle>
        <CardDescription className="text-xs">Allocations, agent spending, and adjustments — immutable record.</CardDescription>
      </CardHeader>
      <CardContent>
        {transactions.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">No transactions yet.</p>
        ) : (
          <div className="space-y-1">
            {transactions.map((t) => (
              <div key={t.id} className="flex items-center gap-2 border-b py-1.5 text-xs last:border-0">
                <span className="text-muted-foreground">
                  {new Date(t.createdAt).toLocaleDateString()} {new Date(t.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
                <Badge variant="secondary" className="text-[9px]">{t.actor}</Badge>
                <span className="font-medium">{t.type}</span>
                {t.pool && <span className="text-muted-foreground">({t.pool})</span>}
                <span className="ml-auto font-semibold">${t.amount.toFixed(2)}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
