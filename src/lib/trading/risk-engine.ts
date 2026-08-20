// Trading Risk Engine — backend-authoritative limits (blueprint §36, §82).
// Neither the UI nor the Economic Agent can override these: every order
// passes through checkOrder() server-side before execution.

import { db } from "@/lib/db"

export interface RiskPolicy {
  maxRiskPerTradePct: number   // max % of equity per single trade
  maxDailyLossPct: number      // stop trading after losing this % in a day
  maxOpenPositions: number
  maxPositionSizePct: number   // max % of equity in one symbol
}

/** Default policy — conservative. Configurable per-user later via settings. */
export const DEFAULT_POLICY: RiskPolicy = {
  maxRiskPerTradePct: 25,
  maxDailyLossPct: 20,
  maxOpenPositions: 10,
  maxPositionSizePct: 50,
}

export interface OrderCheck {
  allowed: boolean
  reason: string | null
}

export async function checkOrder(opts: {
  userId: string
  side: "BUY" | "SELL"
  total: number       // order value in $
  symbol: string
  equity: number      // cash + position value
  actor: "user" | "agent"
}): Promise<OrderCheck> {
  const { userId, side, total, symbol, equity, actor } = opts
  const policy = DEFAULT_POLICY

  if (side === "BUY") {
    // Per-trade size limit.
    if (equity > 0 && (total / equity) * 100 > policy.maxRiskPerTradePct) {
      return {
        allowed: false,
        reason: `Order is ${((total / equity) * 100).toFixed(1)}% of equity — the risk policy caps single trades at ${policy.maxRiskPerTradePct}%.`,
      }
    }
    // Concentration limit per symbol.
    const open = await db.trade.findMany({ where: { userId, status: "OPEN", symbol } })
    const existingValue = open.reduce((s, t) => s + (t.side === "BUY" ? t.total : -t.total), 0)
    if (equity > 0 && ((existingValue + total) / equity) * 100 > policy.maxPositionSizePct) {
      return {
        allowed: false,
        reason: `This would put more than ${policy.maxPositionSizePct}% of equity into ${symbol} — blocked by the concentration limit.`,
      }
    }
    // Open position count.
    const openSymbols = await db.trade.findMany({
      where: { userId, status: "OPEN" },
      select: { symbol: true },
      distinct: ["symbol"],
    })
    const holdsSymbol = openSymbols.some((o) => o.symbol === symbol)
    if (!holdsSymbol && openSymbols.length >= policy.maxOpenPositions) {
      return {
        allowed: false,
        reason: `Already holding ${openSymbols.length} symbols — the policy caps concurrent positions at ${policy.maxOpenPositions}.`,
      }
    }
  }

  // Daily loss circuit-breaker (applies to agent orders strictly; the human
  // gets the same check so paper practice builds real discipline).
  const dayStart = new Date()
  dayStart.setHours(0, 0, 0, 0)
  const todayClosed = await db.trade.findMany({
    where: { userId, status: "CLOSED", closedAt: { gte: dayStart } },
  })
  const todayPnl = todayClosed.reduce((s, t) => s + (t.pnl ?? 0), 0)
  if (equity > 0 && todayPnl < 0 && (Math.abs(todayPnl) / equity) * 100 >= policy.maxDailyLossPct) {
    return {
      allowed: false,
      reason: `Daily loss limit reached (${policy.maxDailyLossPct}% of equity). Trading resumes tomorrow — protecting capital is the correct move now.`,
    }
  }

  void actor // reserved: stricter agent-specific limits arrive with real trading
  return { allowed: true, reason: null }
}
