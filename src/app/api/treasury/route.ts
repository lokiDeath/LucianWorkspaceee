import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// LUCIAN Treasury (blueprint §40-45): control layer over EXTERNAL financial
// providers. Honest architecture: accounts start SETUP_REQUIRED with null
// balances — funds are never faked. Agent Capital pools are internal
// budgeting records that gate what the agent may spend (enforced server-side).

const POOLS = ["business", "trading", "investing", "experiments", "research"]
const ACCOUNT_KINDS = ["bank", "card", "crypto", "brokerage", "exchange"]

export async function GET() {
  try {
    const u = await requireUser()
    const [accounts, allocations, transactions] = await Promise.all([
      db.treasuryAccount.findMany({ where: { userId: u.id }, orderBy: { createdAt: "asc" } }),
      db.agentCapitalAllocation.findMany({ where: { userId: u.id } }),
      db.treasuryTransaction.findMany({
        where: { userId: u.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ])
    const agentCapitalTotal = allocations.reduce((s, a) => s + a.amount, 0)
    const agentSpentTotal = allocations.reduce((s, a) => s + a.spent, 0)
    return NextResponse.json({
      accounts,
      allocations,
      transactions,
      agentCapitalTotal,
      agentSpentTotal,
      pools: POOLS,
      accountKinds: ACCOUNT_KINDS,
    })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()

    // Add an account shell — starts SETUP_REQUIRED, no fake balance (§104).
    if (body.action === "add_account") {
      if (!body.name?.trim() || !ACCOUNT_KINDS.includes(body.kind)) {
        return NextResponse.json({ error: "name and valid kind required" }, { status: 400 })
      }
      const account = await db.treasuryAccount.create({
        data: { userId: u.id, name: String(body.name).trim(), kind: body.kind },
      })
      await db.auditLog.create({
        data: { userId: u.id, actor: "user", action: "treasury_account_added", category: "financial", metadata: account.id },
      })
      return NextResponse.json({ account })
    }

    // Allocate / adjust Agent Capital for a pool.
    if (body.action === "allocate") {
      if (!POOLS.includes(body.pool) || typeof body.amount !== "number" || body.amount < 0) {
        return NextResponse.json({ error: "valid pool and non-negative amount required" }, { status: 400 })
      }
      const prev = await db.agentCapitalAllocation.findUnique({
        where: { userId_pool: { userId: u.id, pool: body.pool } },
      })
      const allocation = await db.agentCapitalAllocation.upsert({
        where: { userId_pool: { userId: u.id, pool: body.pool } },
        create: { userId: u.id, pool: body.pool, amount: body.amount },
        update: { amount: body.amount },
      })
      const delta = body.amount - (prev?.amount ?? 0)
      await db.treasuryTransaction.create({
        data: {
          userId: u.id,
          actor: "user",
          type: delta >= 0 ? "ALLOCATION" : "DEALLOCATION",
          pool: body.pool,
          amount: Math.abs(delta),
          reason: `Agent Capital ${body.pool} pool set to $${body.amount}`,
        },
      })
      await db.auditLog.create({
        data: {
          userId: u.id, actor: "user", action: "agent_capital_allocated", category: "financial",
          amount: body.amount, currency: "USD", metadata: body.pool,
        },
      })
      return NextResponse.json({ allocation })
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function DELETE(req: Request) {
  try {
    const u = await requireUser()
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("accountId")
    if (!id) return NextResponse.json({ error: "accountId required" }, { status: 400 })
    const existing = await db.treasuryAccount.findFirst({ where: { id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.treasuryAccount.delete({ where: { id } })
    await db.auditLog.create({
      data: { userId: u.id, actor: "user", action: "treasury_account_removed", category: "financial", metadata: existing.name },
    })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
