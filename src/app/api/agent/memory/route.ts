import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Global Economic Memory — structured facts the agent uses across all chats.
// The user can inspect, edit, and delete everything (blueprint section 68).

const CATEGORIES = [
  "profile", "capital", "business", "investment",
  "trading", "opportunity", "lesson", "fact",
]

export async function GET(req: Request) {
  try {
    const u = await requireUser()
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const q = searchParams.get("q")?.toLowerCase()
    const where: { userId: string; category?: string } = { userId: u.id }
    if (category && CATEGORIES.includes(category)) where.category = category
    let memories = await db.agentMemory.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 500,
    })
    if (q) {
      memories = memories.filter(
        (m) => m.key.toLowerCase().includes(q) || m.value.toLowerCase().includes(q),
      )
    }
    return NextResponse.json({ memories, categories: CATEGORIES })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { category, key, value, source } = await req.json()
    if (!CATEGORIES.includes(category) || !key?.trim() || !value?.trim()) {
      return NextResponse.json({ error: "category, key and value are required" }, { status: 400 })
    }
    const memory = await db.agentMemory.upsert({
      where: { userId_category_key: { userId: u.id, category, key: key.trim() } },
      create: { userId: u.id, category, key: key.trim(), value: value.trim(), source: source ?? "manual" },
      update: { value: value.trim(), source: source ?? "manual" },
    })
    return NextResponse.json({ memory })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

export async function DELETE(req: Request) {
  try {
    const u = await requireUser()
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id")
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })
    const existing = await db.agentMemory.findFirst({ where: { id, userId: u.id } })
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.agentMemory.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
