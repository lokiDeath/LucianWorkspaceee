import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"
import { getQuote } from "@/lib/trading/market-data"
import { checkOrder } from "@/lib/trading/risk-engine"

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { symbol, side, quantity, notes, actor } = await req.json()
    if (!symbol || !side || !quantity) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 })
    }
    if (!["BUY", "SELL"].includes(side)) {
      return NextResponse.json({ error: "Invalid side" }, { status: 400 })
    }
    const qty = Number(quantity)
    if (!Number.isFinite(qty) || qty <= 0) {
      return NextResponse.json({ error: "Quantity must be positive" }, { status: 400 })
    }
    const quote = await getQuote(symbol)
    if (!quote) {
      return NextResponse.json(
        { error: "Symbol unavailable — live price could not be fetched right now" },
        { status: 400 },
      )
    }
    const price = quote.price
    const total = +(price * qty).toFixed(2)

    // Validate cash/position
    const settings = await db.userSettings.findUnique({ where: { userId: u.id } })
    const cash = settings?.tradingBalance ?? 1000
    const openTrades = await db.trade.findMany({ where: { userId: u.id, status: "OPEN", symbol: symbol.toUpperCase() } })
    let held = 0
    for (const t of openTrades) {
      held += t.side === "BUY" ? t.quantity : -t.quantity
    }
    if (side === "BUY" && total > cash) {
      return NextResponse.json({ error: "Insufficient virtual cash" }, { status: 400 })
    }
    if (side === "SELL" && qty > held) {
      return NextResponse.json({ error: "Insufficient position to sell" }, { status: 400 })
    }

    // Server-side Risk Engine — applies to human AND agent orders alike.
    const allOpen = await db.trade.findMany({ where: { userId: u.id, status: "OPEN" } })
    const openValue = allOpen.reduce((s, t) => s + (t.side === "BUY" ? t.total : -t.total), 0)
    const risk = await checkOrder({
      userId: u.id,
      side: side as "BUY" | "SELL",
      total,
      symbol: symbol.toUpperCase(),
      equity: cash + openValue,
      actor: actor === "agent" ? "agent" : "user",
    })
    if (!risk.allowed) {
      return NextResponse.json({ error: `Risk policy: ${risk.reason}` }, { status: 403 })
    }

    const trade = await db.trade.create({
      data: {
        userId: u.id,
        symbol: symbol.toUpperCase(),
        side,
        quantity: qty,
        price,
        total,
        notes: notes || null,
      },
    })

    // Update cash balance
    if (side === "BUY") {
      await db.userSettings.update({ where: { userId: u.id }, data: { tradingBalance: cash - total } })
    } else {
      await db.userSettings.update({ where: { userId: u.id }, data: { tradingBalance: cash + total } })
    }

    await db.activityLog.create({ data: { userId: u.id, action: "trade", metadata: `${side} ${qty} ${symbol}` } })

    return NextResponse.json({ trade })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}

// Close all open positions at current market price (used by reset and "close all")
export async function DELETE() {
  try {
    const u = await requireUser()
    await db.trade.deleteMany({ where: { userId: u.id } })
    await db.userSettings.update({ where: { userId: u.id }, data: { tradingBalance: 1000 } })
    await db.activityLog.create({ data: { userId: u.id, action: "trading_reset" } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
