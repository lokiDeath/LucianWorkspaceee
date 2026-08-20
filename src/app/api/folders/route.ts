import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    const u = await requireUser()
    const folders = await db.folder.findMany({
      where: { userId: u.id },
      orderBy: { updatedAt: "desc" },
    })
    return NextResponse.json({ folders })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { name, color, icon, parentId } = await req.json()
    if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 })
    const folder = await db.folder.create({
      data: { userId: u.id, name, color: color || "#71717a", icon: icon || null, parentId: parentId || null },
    })
    return NextResponse.json({ folder })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  try {
    const u = await requireUser()
    const { id, name, color, icon } = await req.json()
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })
    await db.folder.updateMany({ where: { id, userId: u.id }, data: { name, color, icon } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const u = await requireUser()
    const { id } = await req.json()
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })
    await db.folder.deleteMany({ where: { id, userId: u.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
