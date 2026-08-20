import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"
import { KNOWLEDGE_ITEMS, KNOWLEDGE_CATEGORIES } from "@/lib/knowledge-data"

export async function GET() {
  await requireUser()
  return NextResponse.json({ items: KNOWLEDGE_ITEMS, categories: KNOWLEDGE_CATEGORIES })
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { itemId, status, progress, notes, highlights, quotes } = await req.json()
    if (!itemId) return NextResponse.json({ error: "Missing itemId" }, { status: 400 })
    const data: any = {}
    if (status) data.status = status
    if (typeof progress === "number") data.progress = progress
    if (notes !== undefined) data.notes = notes
    if (highlights !== undefined) data.highlights = highlights
    if (quotes !== undefined) data.quotes = quotes

    const rec = await db.knowledgeProgress.upsert({
      where: { userId_itemId: { userId: u.id, itemId } },
      create: { userId: u.id, itemId, ...data },
      update: data,
    })
    return NextResponse.json({ progress: rec })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
