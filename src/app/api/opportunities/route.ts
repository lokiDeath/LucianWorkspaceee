import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Opportunity pipeline (blueprint sections 24-25). Used by both the human
// (Research Center UI) and the Economic Agent (research tools).

const STAGES = [
  "DISCOVERED", "RESEARCHING", "SHORTLISTED", "TESTING", "APPROVED",
  "BUILDING", "LAUNCHED", "OPERATING", "PROFITABLE", "FAILED", "PAUSED", "REJECTED",
]

export async function GET() {
  try {
    const u = await requireUser()
    const opportunities = await db.opportunity.findMany({
      where: { userId: u.id },
      orderBy: { updatedAt: "desc" },
      take: 200,
    })
    return NextResponse.json({ opportunities, stages: STAGES })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()
    if (!body.name?.trim()) return NextResponse.json({ error: "name required" }, { status: 400 })
    const opportunity = await db.opportunity.create({
      data: {
        userId: u.id,
        name: String(body.name).trim(),
        description: String(body.description ?? ""),
        score: Math.max(0, Math.min(100, Number(body.score) || 0)),
        demand: String(body.demand ?? "Unknown"),
        competition: String(body.competition ?? "Unknown"),
        startupCost: String(body.startupCost ?? ""),
        difficulty: String(body.difficulty ?? "Medium"),
        revenueModel: String(body.revenueModel ?? ""),
        risks: String(body.risks ?? ""),
        recommendation: String(body.recommendation ?? ""),
        source: body.source === "agent" ? "agent" : "manual",
      },
    })
    return NextResponse.json({ opportunity })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function PATCH(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()
    const existing = await db.opportunity.findFirst({ where: { id: body.id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const data: Record<string, unknown> = {}
    if (typeof body.stage === "string" && STAGES.includes(body.stage)) data.stage = body.stage
    for (const f of ["name", "description", "demand", "competition", "startupCost", "difficulty", "revenueModel", "risks", "recommendation"]) {
      if (typeof body[f] === "string") data[f] = body[f]
    }
    if (typeof body.score === "number") data.score = Math.max(0, Math.min(100, Math.round(body.score)))
    const opportunity = await db.opportunity.update({ where: { id: body.id }, data })
    return NextResponse.json({ opportunity })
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
    const existing = await db.opportunity.findFirst({ where: { id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.opportunity.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
