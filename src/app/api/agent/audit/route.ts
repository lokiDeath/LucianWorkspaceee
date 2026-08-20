import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Audit log — records meaningful agent/user actions. Records are immutable:
// there is intentionally no PATCH or DELETE on this route (blueprint §54).

export async function GET(req: Request) {
  try {
    const u = await requireUser()
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const logs = await db.auditLog.findMany({
      where: { userId: u.id, ...(category ? { category } : {}) },
      orderBy: { createdAt: "desc" },
      take: 200,
    })
    return NextResponse.json({ logs })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { action, category, metadata, amount, currency, reason, actor } = await req.json()
    if (!action || typeof action !== "string") {
      return NextResponse.json({ error: "action required" }, { status: 400 })
    }
    const log = await db.auditLog.create({
      data: {
        userId: u.id,
        actor: actor === "agent" ? "agent" : "user",
        action: action.slice(0, 100),
        category: typeof category === "string" ? category.slice(0, 40) : "general",
        metadata: typeof metadata === "string" ? metadata.slice(0, 1000) : null,
        amount: typeof amount === "number" ? amount : null,
        currency: typeof currency === "string" ? currency.slice(0, 10) : null,
        reason: typeof reason === "string" ? reason.slice(0, 500) : null,
      },
    })
    return NextResponse.json({ log })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
