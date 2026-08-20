import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { getKlines } from "@/lib/trading/market-data"

// Candlestick history for the trading chart. Live data (Binance) for crypto;
// returns 404 honestly for simulated symbols instead of inventing candles.

export async function GET(req: Request) {
  try {
    await requireUser()
    const { searchParams } = new URL(req.url)
    const symbol = searchParams.get("symbol") ?? "BTC"
    const interval = searchParams.get("interval") ?? "15m"
    const klines = await getKlines(symbol, interval)
    if (!klines) {
      return NextResponse.json(
        { error: "No live chart data for this symbol (simulated price only)" },
        { status: 404 },
      )
    }
    return NextResponse.json({ symbol: symbol.toUpperCase(), interval, klines })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
