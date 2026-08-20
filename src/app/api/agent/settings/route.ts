import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Economic Agent settings. API keys are stored server-side and NEVER sent
// back in full — only a boolean "configured" flag + last 4 chars.

function maskKey(key: string | null): { configured: boolean; hint: string | null } {
  if (!key) return { configured: false, hint: null }
  return { configured: true, hint: `...${key.slice(-4)}` }
}

async function getOrCreateSettings(userId: string) {
  let s = await db.agentSettings.findUnique({ where: { userId } })
  if (!s) s = await db.agentSettings.create({ data: { userId } })
  return s
}

export async function GET() {
  try {
    const u = await requireUser()
    const s = await getOrCreateSettings(u.id)
    return NextResponse.json({
      settings: {
        enabled: s.enabled,
        operatingMode: s.operatingMode,
        routingMode: s.routingMode,
        fixedModel: s.fixedModel,
        keys: {
          openrouter: maskKey(s.openrouterKey),
          openai: maskKey(s.openaiKey),
          anthropic: maskKey(s.anthropicKey),
          gemini: maskKey(s.geminiKey),
          deepseek: maskKey(s.deepseekKey),
        },
        permissions: {
          allowResearch: s.allowResearch,
          allowWorkspace: s.allowWorkspace,
          allowPaperTrading: s.allowPaperTrading,
          allowRealTrading: s.allowRealTrading,
          allowInvesting: s.allowInvesting,
          allowTreasuryRead: s.allowTreasuryRead,
          allowTreasurySpend: s.allowTreasurySpend,
          allowSelfUpdate: s.allowSelfUpdate,
        },
      },
    })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function PATCH(req: Request) {
  try {
    const u = await requireUser()
    await getOrCreateSettings(u.id)
    const body = await req.json()

    const data: Record<string, unknown> = {}
    // Toggles / modes
    if (typeof body.enabled === "boolean") data.enabled = body.enabled
    if (["ADVISOR", "OPERATOR", "AUTONOMOUS"].includes(body.operatingMode)) data.operatingMode = body.operatingMode
    if (["smart", "fixed"].includes(body.routingMode)) data.routingMode = body.routingMode
    if (typeof body.fixedModel === "string" || body.fixedModel === null) data.fixedModel = body.fixedModel
    // API keys (write-only; empty string clears)
    for (const k of ["openrouterKey", "openaiKey", "anthropicKey", "geminiKey", "deepseekKey"] as const) {
      if (typeof body[k] === "string") data[k] = body[k].trim() === "" ? null : body[k].trim()
    }
    // Permissions
    for (const p of [
      "allowResearch", "allowWorkspace", "allowPaperTrading", "allowRealTrading",
      "allowInvesting", "allowTreasuryRead", "allowTreasurySpend", "allowSelfUpdate",
    ] as const) {
      if (typeof body[p] === "boolean") data[p] = body[p]
    }

    const s = await db.agentSettings.update({ where: { userId: u.id }, data })
    await db.activityLog.create({
      data: { userId: u.id, action: "agent_settings_updated", metadata: Object.keys(data).join(",") },
    })
    return NextResponse.json({ ok: true, enabled: s.enabled })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed"
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 500 })
  }
}
