"use client";

// Economic Agent — paper trading tools (blueprint §35).
// All orders go through /api/trading/trade which enforces the server-side
// Risk Engine — the agent CANNOT bypass limits (§36). Real trading tools
// arrive only after broker connections exist (§104: nothing faked).

import type { ToolCall, ToolResult } from "./workspace-tools";

async function getMarketTool(): Promise<ToolResult> {
  const res = await fetch("/api/trading");
  if (!res.ok) return { ok: false, output: "Could not load market data." };
  const d = await res.json();
  const lines = (d.symbols as { symbol: string; price: number; changePct24h: number | null; source: string }[])
    .map((s) => `- ${s.symbol}: $${s.price}${s.changePct24h !== null ? ` (${s.changePct24h.toFixed(2)}% 24h)` : ""} [${s.source}]`);
  const positions = (d.positions as { symbol: string; qty: number; value: number; pnl: number }[])
    .map((p) => `- ${p.symbol}: qty=${p.qty.toFixed(6)} value=$${p.value.toFixed(2)} pnl=$${p.pnl.toFixed(2)}`);
  return {
    ok: true,
    output: [
      `PAPER ACCOUNT — cash: $${d.cash.toFixed(2)}, equity: $${d.totalEquity.toFixed(2)}, unrealized P/L: $${d.unrealizedPnl.toFixed(2)}, realized P/L: $${d.realizedPnl.toFixed(2)}`,
      `MARKET (live = real Binance prices, simulated = labeled):`,
      ...lines,
      positions.length > 0 ? `OPEN POSITIONS:\n${positions.join("\n")}` : "OPEN POSITIONS: none",
    ].join("\n"),
  };
}

async function paperOrderTool(args: Record<string, unknown>): Promise<ToolResult> {
  const symbol = String(args.symbol ?? "").toUpperCase();
  const side = String(args.side ?? "").toUpperCase();
  const quantity = Number(args.quantity);
  if (!symbol || !["BUY", "SELL"].includes(side) || !Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, output: "place_paper_order needs symbol, side (BUY/SELL), quantity (positive number)." };
  }
  const res = await fetch("/api/trading/trade", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      symbol, side, quantity,
      notes: String(args.reason ?? "Economic Agent paper trade"),
      actor: "agent",
    }),
  });
  const d = await res.json();
  if (!res.ok) {
    return { ok: false, output: `Order rejected: ${d.error ?? res.status}` };
  }
  return {
    ok: true,
    output: `Paper order executed: ${side} ${quantity} ${symbol} @ $${d.trade.price} (total $${d.trade.total}).`,
  };
}

export const TRADING_TOOL_NAMES = ["get_market", "place_paper_order"] as const;

export async function executeTradingTool(
  call: ToolCall,
  permissions: { allowPaperTrading: boolean },
): Promise<ToolResult> {
  if (!permissions.allowPaperTrading) {
    return {
      ok: false,
      output: "Paper Trading is disabled in Agent Settings. The owner must enable it first.",
    };
  }
  try {
    switch (call.name) {
      case "get_market": return await getMarketTool();
      case "place_paper_order": return await paperOrderTool(call.args);
      default:
        return { ok: false, output: `Unknown trading tool "${call.name}".` };
    }
  } catch (err) {
    return { ok: false, output: `Tool ${call.name} failed: ${err instanceof Error ? err.message : String(err)}` };
  }
}
