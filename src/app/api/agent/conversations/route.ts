import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// List + create Economic Agent conversations.

export async function GET(req: Request) {
  try {
    const u = await requireUser()
    const { searchParams } = new URL(req.url)
    const q = searchParams.get("q")?.trim().toLowerCase()

    const conversations = await db.conversation.findMany({
      where: { userId: u.id, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      take: 100,
    })

    // Simple search across title + summary; message-content search on demand.
    let results = conversations
    if (q) {
      const titleMatches = conversations.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          (c.summary ?? "").toLowerCase().includes(q),
      )
      const msgMatches = await db.message.findMany({
        where: {
          content: { contains: q },
          conversation: { userId: u.id, status: "ACTIVE" },
        },
        select: { conversationId: true },
        take: 50,
      })
      const ids = new Set([...titleMatches.map((c) => c.id), ...msgMatches.map((m) => m.conversationId)])
      results = conversations.filter((c) => ids.has(c.id))
    }

    return NextResponse.json({ conversations: results })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json().catch(() => ({}))
    const conversation = await db.conversation.create({
      data: {
        userId: u.id,
        title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : "New Chat",
        defaultModel: typeof body.model === "string" ? body.model : null,
      },
    })
    return NextResponse.json({ conversation })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
