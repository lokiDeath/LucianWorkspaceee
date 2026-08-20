import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function PUT(req: Request) {
  try {
    const u = await requireUser()
    const { name } = await req.json()
    if (typeof name !== "string" || name.length > 64) {
      return NextResponse.json({ error: "Invalid name" }, { status: 400 })
    }
    await db.user.update({ where: { id: u.id }, data: { name } })
    await db.activityLog.create({ data: { userId: u.id, action: "profile_update", metadata: "name" } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
