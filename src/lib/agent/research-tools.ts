"use client";

// Economic Agent — research tools (blueprint §23-25).
// save_opportunity: persists a structured Opportunity Report to the pipeline.
// list_opportunities / list_businesses: read the current economic state.
// Gated behind the Research capability switch.

import type { ToolCall, ToolResult } from "./workspace-tools";

async function saveOpportunityTool(args: Record<string, unknown>): Promise<ToolResult> {
  const name = String(args.name ?? "").trim();
  if (!name) return { ok: false, output: "save_opportunity needs at least a name." };
  const res = await fetch("/api/opportunities", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      description: String(args.description ?? ""),
      score: Number(args.score) || 0,
      demand: String(args.demand ?? "Unknown"),
      competition: String(args.competition ?? "Unknown"),
      startupCost: String(args.startupCost ?? ""),
      difficulty: String(args.difficulty ?? "Medium"),
      revenueModel: String(args.revenueModel ?? ""),
      risks: String(args.risks ?? ""),
      recommendation: String(args.recommendation ?? ""),
      source: "agent",
    }),
  });
  if (!res.ok) return { ok: false, output: `Failed to save opportunity (${res.status}).` };
  const d = await res.json();
  return {
    ok: true,
    output: `Opportunity "${name}" saved to the pipeline (id=${d.opportunity.id}, stage=DISCOVERED). The owner can review it in the Economy Hub.`,
  };
}

async function listOpportunitiesTool(): Promise<ToolResult> {
  const res = await fetch("/api/opportunities");
  if (!res.ok) return { ok: false, output: "Could not load opportunities." };
  const d = await res.json();
  const opps = d.opportunities as { id: string; name: string; stage: string; score: number }[];
  if (opps.length === 0) return { ok: true, output: "The opportunity pipeline is empty." };
  return {
    ok: true,
    output: `Opportunity pipeline:\n${opps.map((o) => `- [${o.stage}] ${o.name} (score ${o.score}/100, id=${o.id})`).join("\n")}`,
  };
}

async function listBusinessesTool(): Promise<ToolResult> {
  const res = await fetch("/api/businesses");
  if (!res.ok) return { ok: false, output: "Could not load businesses." };
  const d = await res.json();
  const list = d.businesses as { id: string; name: string; status: string; revenue: number; expenses: number; profit: number }[];
  if (list.length === 0) return { ok: true, output: "No businesses exist yet." };
  return {
    ok: true,
    output: `Businesses:\n${list.map((b) => `- ${b.name} [${b.status}] revenue=$${b.revenue.toFixed(2)} expenses=$${b.expenses.toFixed(2)} profit=$${b.profit.toFixed(2)}`).join("\n")}`,
  };
}

export const RESEARCH_TOOL_NAMES = [
  "save_opportunity", "list_opportunities", "list_businesses",
] as const;

export async function executeResearchTool(
  call: ToolCall,
  permissions: { allowResearch: boolean },
): Promise<ToolResult> {
  if (!permissions.allowResearch) {
    return { ok: false, output: "Research capability is disabled in Agent Settings." };
  }
  try {
    switch (call.name) {
      case "save_opportunity": return await saveOpportunityTool(call.args);
      case "list_opportunities": return await listOpportunitiesTool();
      case "list_businesses": return await listBusinessesTool();
      default:
        return { ok: false, output: `Unknown research tool "${call.name}".` };
    }
  } catch (err) {
    return { ok: false, output: `Tool ${call.name} failed: ${err instanceof Error ? err.message : String(err)}` };
  }
}
