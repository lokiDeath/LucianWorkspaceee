import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Task control: pause / resume / cancel / update progress & steps.

const VALID_TRANSITIONS: Record<string, string[]> = {
  PLANNING: ["RUNNING", "CANCELLED"],
  RUNNING: ["PAUSED", "WAITING_FOR_APPROVAL", "COMPLETED", "FAILED", "CANCELLED"],
  WAITING_FOR_APPROVAL: ["RUNNING", "CANCELLED"],
  PAUSED: ["RUNNING", "CANCELLED"],
  FAILED: ["RUNNING"],
  COMPLETED: [],
  CANCELLED: [],
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const u = await requireUser()
    const { id } = await params
    const task = await db.agentTask.findFirst({ where: { id, userId: u.id } })
    if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 })

    const body = await req.json()
    const data: Record<string, unknown> = {}

    if (typeof body.status === "string") {
      const allowed = VALID_TRANSITIONS[task.status] ?? []
      if (!allowed.includes(body.status)) {
        return NextResponse.json(
          { error: `Cannot move task from ${task.status} to ${body.status}` },
          { status: 400 },
        )
      }
      data.status = body.status
      if (body.status === "RUNNING" && !task.startedAt) data.startedAt = new Date()
      if (body.status === "COMPLETED" || body.status === "CANCELLED") data.completedAt = new Date()
      if (body.status === "COMPLETED") data.progress = 100
    }
    if (typeof body.progress === "number") {
      data.progress = Math.max(0, Math.min(100, Math.round(body.progress)))
    }

    const updated = await db.agentTask.update({
      where: { id },
      data,
      include: { steps: { orderBy: { order: "asc" } } },
    })

    // Step updates (mark done/failed).
    if (body.stepId && typeof body.stepStatus === "string") {
      await db.agentTaskStep.updateMany({
        where: { id: body.stepId, taskId: id },
        data: {
          status: body.stepStatus,
          resultSummary: typeof body.stepResult === "string" ? body.stepResult : undefined,
          completedAt: ["DONE", "FAILED", "SKIPPED"].includes(body.stepStatus) ? new Date() : undefined,
        },
      })
    }

    await db.auditLog.create({
      data: { userId: u.id, actor: "user", action: `task_${(data.status as string) ?? "updated"}`.toLowerCase(), category: "agent", metadata: id },
    })
    return NextResponse.json({ task: updated })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const u = await requireUser()
    const { id } = await params
    const task = await db.agentTask.findFirst({ where: { id, userId: u.id } })
    if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.agentTask.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
