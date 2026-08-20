import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"
import { getAllQuotes } from "@/lib/trading/market-data"

// Paper trading engine backed by REAL live market prices for crypto
// (Binance public API) and clearly-labeled simulated prices for stocks.

export async function GET() {
  try {
    const u = await requireUser()
    const quotes = await getAllQuotes()
    const symbols = quotes.map((q) => ({
      symbol: q.symbol,
      price: q.price,
      changePct24h: q.changePct24h,
      source: q.source,
    }))
    const priceMap = new Map(quotes.map((q) => [q.symbol, q.price]))

    // Compute current portfolio value
    const trades = await db.trade.findMany({ where: { userId: u.id, status: "OPEN" } })
    const positions: Record<string, { qty: number; cost: number }> = {}
    for (const t of trades) {
      const k = t.symbol
      if (!positions[k]) positions[k] = { qty: 0, cost: 0 }
      const signed = t.side === "BUY" ? t.quantity : -t.quantity
      positions[k].qty += signed
      positions[k].cost += t.total * (t.side === "BUY" ? 1 : -1)
    }

    let positionValue = 0
    let costBasis = 0
    const positionRows: Array<{
      symbol: string
      qty: number
      price: number
      value: number
      cost: number
      pnl: number
    }> = []
    for (const k of Object.keys(positions)) {
      if (positions[k].qty === 0) continue
      const price = priceMap.get(k) ?? 0
      const value = positions[k].qty * price
      const cost = positions[k].cost
      const pnl = value - cost
      positionValue += value
      costBasis += cost
      positionRows.push({ symbol: k, qty: positions[k].qty, price, value, cost, pnl })
    }

    const settings = await db.userSettings.findUnique({ where: { userId: u.id } })
    const cash = settings?.tradingBalance ?? 1000
    const realized = await db.trade.aggregate({ where: { userId: u.id, status: "CLOSED" }, _sum: { pnl: true } })
    const realizedPnl = realized._sum.pnl || 0
    const totalEquity = cash + positionValue
    const unrealizedPnl = positionValue - costBasis

    const history = await db.trade.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    })

    return NextResponse.json({
      symbols,
      positions: positionRows,
      cash,
      positionValue,
      totalEquity,
      realizedPnl,
      unrealizedPnl,
      history,
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}
