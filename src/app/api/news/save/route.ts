import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { articleId, title, description, url, source, category, imageUrl, publishedAt } = await req.json()
    if (!articleId || !title) return NextResponse.json({ error: "Missing fields" }, { status: 400 })
    const saved = await db.savedArticle.upsert({
      where: { userId_articleId: { userId: u.id, articleId } },
      create: {
        userId: u.id,
        articleId, title, description, url, source, category, imageUrl, publishedAt,
      },
      update: { title, description, url, source, category, imageUrl, publishedAt },
    })
    await db.activityLog.create({ data: { userId: u.id, action: "news_save", metadata: title } })
    return NextResponse.json({ saved })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const u = await requireUser()
    const { searchParams } = new URL(req.url)
    const articleId = searchParams.get("articleId")
    if (!articleId) return NextResponse.json({ error: "Missing articleId" }, { status: 400 })
    await db.savedArticle.deleteMany({ where: { userId: u.id, articleId } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
