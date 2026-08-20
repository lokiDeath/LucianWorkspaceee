import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Single conversation: fetch messages, rename, archive/delete.

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const u = await requireUser()
    const { id } = await params
    const conversation = await db.conversation.findFirst({
      where: { id, userId: u.id },
    })
    if (!conversation) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const messages = await db.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: "asc" },
      take: 500,
    })
    return NextResponse.json({ conversation, messages })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const u = await requireUser()
    const { id } = await params
    const existing = await db.conversation.findFirst({ where: { id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const body = await req.json()
    const data: Record<string, unknown> = {}
    if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim()
    if (body.status === "ARCHIVED") { data.status = "ARCHIVED"; data.archivedAt = new Date() }
    if (typeof body.defaultModel === "string" || body.defaultModel === null) data.defaultModel = body.defaultModel
    const conversation = await db.conversation.update({ where: { id }, data })
    return NextResponse.json({ conversation })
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
    const existing = await db.conversation.findFirst({ where: { id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.conversation.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
