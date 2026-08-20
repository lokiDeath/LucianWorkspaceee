import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Approval Center — pending agent requests requiring the owner's decision.
// Approvals are backend-authoritative: nothing executes until status flips
// to APPROVED, and audit records are immutable.

export async function GET(req: Request) {
  try {
    const u = await requireUser()
    const { searchParams } = new URL(req.url)
    const all = searchParams.get("all") === "1"
    const approvals = await db.agentApproval.findMany({
      where: { userId: u.id, ...(all ? {} : { status: "PENDING" }) },
      orderBy: { createdAt: "desc" },
      take: 100,
    })
    return NextResponse.json({ approvals })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function PATCH(req: Request) {
  try {
    const u = await requireUser()
    const { id, decision } = await req.json()
    if (!id || !["APPROVED", "REJECTED"].includes(decision)) {
      return NextResponse.json({ error: "id and decision (APPROVED/REJECTED) required" }, { status: 400 })
    }
    const approval = await db.agentApproval.findFirst({ where: { id, userId: u.id } })
    if (!approval) return NextResponse.json({ error: "Not found" }, { status: 404 })
    if (approval.status !== "PENDING") {
      return NextResponse.json({ error: "Already resolved" }, { status: 409 })
    }
    const updated = await db.agentApproval.update({
      where: { id },
      data: { status: decision, resolvedAt: new Date() },
    })
    await db.auditLog.create({
      data: {
        userId: u.id,
        actor: "user",
        action: `approval_${decision.toLowerCase()}`,
        category: "agent",
        amount: approval.amount,
        currency: approval.currency,
        reason: approval.description,
        metadata: id,
      },
    })
    return NextResponse.json({ approval: updated })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
