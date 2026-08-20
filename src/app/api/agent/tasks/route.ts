import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Agent Task Engine — list & create multi-step tasks.

export async function GET() {
  try {
    const u = await requireUser()
    const tasks = await db.agentTask.findMany({
      where: { userId: u.id },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
      include: { steps: { orderBy: { order: "asc" } } },
    })
    return NextResponse.json({ tasks })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { title, objective, steps, conversationId } = await req.json()
    if (!title?.trim() || !objective?.trim()) {
      return NextResponse.json({ error: "title and objective required" }, { status: 400 })
    }
    const task = await db.agentTask.create({
      data: {
        userId: u.id,
        title: title.trim(),
        objective: objective.trim(),
        conversationId: conversationId ?? null,
        steps: Array.isArray(steps)
          ? {
              create: steps
                .filter((s: unknown) => typeof s === "string" && (s as string).trim())
                .map((s: string, i: number) => ({ order: i + 1, title: s.trim() })),
            }
          : undefined,
      },
      include: { steps: { orderBy: { order: "asc" } } },
    })
    await db.auditLog.create({
      data: { userId: u.id, actor: "user", action: "task_created", category: "agent", metadata: task.id },
    })
    return NextResponse.json({ task })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
