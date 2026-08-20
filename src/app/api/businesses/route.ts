import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Business module (blueprint sections 26, 57-59): entities with real
// revenue/expense tracking, linkable to Dev Workspace projects.

export async function GET() {
  try {
    const u = await requireUser()
    const businesses = await db.business.findMany({
      where: { userId: u.id },
      orderBy: { updatedAt: "desc" },
      include: { entries: { orderBy: { occurredAt: "desc" }, take: 50 } },
    })
    // Compute revenue / expenses / profit from actual entries.
    const withMetrics = businesses.map((b) => {
      const revenue = b.entries.filter((e) => e.type === "REVENUE").reduce((s, e) => s + e.amount, 0)
      const expenses = b.entries.filter((e) => e.type === "EXPENSE").reduce((s, e) => s + e.amount, 0)
      return { ...b, revenue, expenses, profit: revenue - expenses }
    })
    return NextResponse.json({ businesses: withMetrics })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()
    if (!body.name?.trim()) return NextResponse.json({ error: "name required" }, { status: 400 })
    const business = await db.business.create({
      data: {
        userId: u.id,
        name: String(body.name).trim(),
        description: String(body.description ?? ""),
        projectId: typeof body.projectId === "string" ? body.projectId : null,
        opportunityId: typeof body.opportunityId === "string" ? body.opportunityId : null,
        budget: typeof body.budget === "number" ? body.budget : 0,
      },
    })
    await db.auditLog.create({
      data: { userId: u.id, actor: "user", action: "business_created", category: "general", metadata: business.id },
    })
    return NextResponse.json({ business })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function PATCH(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()
    const existing = await db.business.findFirst({ where: { id: body.id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

    // Add a revenue/expense entry.
    if (body.entry && ["REVENUE", "EXPENSE"].includes(body.entry.type) && typeof body.entry.amount === "number") {
      await db.businessEntry.create({
        data: {
          businessId: existing.id,
          type: body.entry.type,
          amount: Math.abs(body.entry.amount),
          category: String(body.entry.category ?? "general"),
          note: String(body.entry.note ?? ""),
        },
      })
      await db.auditLog.create({
        data: {
          userId: u.id, actor: "user", action: `business_${body.entry.type.toLowerCase()}_added`,
          category: "financial", amount: Math.abs(body.entry.amount), metadata: existing.id,
        },
      })
    }

    const data: Record<string, unknown> = {}
    for (const f of ["name", "description", "notes", "projectId"]) {
      if (typeof body[f] === "string") data[f] = body[f]
    }
    if (typeof body.budget === "number") data.budget = body.budget
    if (["PLANNING", "BUILDING", "OPERATING", "PAUSED", "CLOSED"].includes(body.status)) data.status = body.status

    const business = await db.business.update({
      where: { id: existing.id },
      data,
      include: { entries: { orderBy: { occurredAt: "desc" }, take: 50 } },
    })
    return NextResponse.json({ business })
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
    const existing = await db.business.findFirst({ where: { id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.business.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
