import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET(req: Request) {
  try {
    const u = await requireUser()
    const url = new URL(req.url)
    const folderId = url.searchParams.get("folderId") // 'null' string means root
    const includeArchived = url.searchParams.get("archived") === "1"

    const where: any = { userId: u.id, archived: includeArchived }
    if (folderId === "root") {
      where.folderId = null
    } else if (folderId) {
      where.folderId = folderId
    }

    const notes = await db.note.findMany({
      where,
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    })
    return NextResponse.json({ notes })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { title, content, type, tags, folderId, pinned } = await req.json()
    const note = await db.note.create({
      data: {
        userId: u.id,
        title: title || "Untitled",
        content: content || "",
        type: type || "note",
        tags: tags || "",
        folderId: folderId || null,
        pinned: !!pinned,
      },
    })
    await db.activityLog.create({ data: { userId: u.id, action: "note_create", metadata: note.title } })
    return NextResponse.json({ note })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  try {
    const u = await requireUser()
    const { id, ...fields } = await req.json()
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })
    const allowed = ["title", "content", "type", "tags", "folderId", "pinned", "archived"]
    const data: any = {}
    for (const k of allowed) {
      if (k in fields) data[k] = fields[k]
    }
    const note = await db.note.updateMany({ where: { id, userId: u.id }, data })
    return NextResponse.json({ ok: true, count: note.count })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const u = await requireUser()
    const { id } = await req.json()
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })
    await db.note.deleteMany({ where: { id, userId: u.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
