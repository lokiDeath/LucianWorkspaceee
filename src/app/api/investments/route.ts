import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"
import { getQuote } from "@/lib/trading/market-data"

// Investing (blueprint §37): thesis-driven positions, separate from trading.
// Live P/L is computed against real market prices where available.

export async function GET() {
  try {
    const u = await requireUser()
    const investments = await db.investment.findMany({
      where: { userId: u.id },
      orderBy: { updatedAt: "desc" },
    })
    // Attach live prices where a quote exists (crypto = real, else null).
    const withPrices = await Promise.all(
      investments.map(async (inv) => {
        const quote = await getQuote(inv.symbol).catch(() => null)
        const price = quote?.price ?? null
        const value = price !== null ? price * inv.quantity : null
        const pnl = price !== null && inv.avgCost > 0 ? (price - inv.avgCost) * inv.quantity : null
        return { ...inv, price, priceSource: quote?.source ?? null, value, pnl }
      }),
    )
    return NextResponse.json({ investments: withPrices })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()
    if (!body.symbol?.trim()) return NextResponse.json({ error: "symbol required" }, { status: 400 })
    const investment = await db.investment.create({
      data: {
        userId: u.id,
        symbol: String(body.symbol).trim().toUpperCase(),
        name: String(body.name ?? ""),
        quantity: typeof body.quantity === "number" ? body.quantity : 0,
        avgCost: typeof body.avgCost === "number" ? body.avgCost : 0,
        status: ["WATCHING", "HOLDING", "EXITED"].includes(body.status) ? body.status : "WATCHING",
        thesis: String(body.thesis ?? ""),
        horizon: String(body.horizon ?? ""),
        invalidation: String(body.invalidation ?? ""),
      },
    })
    await db.auditLog.create({
      data: { userId: u.id, actor: "user", action: "investment_added", category: "financial", metadata: investment.symbol },
    })
    return NextResponse.json({ investment })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function PATCH(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()
    const existing = await db.investment.findFirst({ where: { id: body.id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const data: Record<string, unknown> = {}
    for (const f of ["name", "thesis", "horizon", "invalidation"]) {
      if (typeof body[f] === "string") data[f] = body[f]
    }
    for (const f of ["quantity", "avgCost"]) {
      if (typeof body[f] === "number" && body[f] >= 0) data[f] = body[f]
    }
    if (["WATCHING", "HOLDING", "EXITED"].includes(body.status)) data.status = body.status
    const investment = await db.investment.update({ where: { id: body.id }, data })
    return NextResponse.json({ investment })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function DELETE(req: Request) {
  try {
    const u = await requireUser()
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id")
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 })
    const existing = await db.investment.findFirst({ where: { id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.investment.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
