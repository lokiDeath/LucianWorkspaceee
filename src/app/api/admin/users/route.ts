import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    await requireAdmin()
    const users = await db.user.findMany({
      select: {
        id: true, email: true, username: true, name: true, role: true, status: true,
        createdAt: true, lastLoginAt: true,
      },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ users })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdmin()
    const { id, action } = await req.json()
    if (!id || !action) return NextResponse.json({ error: "Missing id or action" }, { status: 400 })
    const allowed = ["enable", "disable", "delete", "promote", "demote"]
    if (!allowed.includes(action)) return NextResponse.json({ error: "Invalid action" }, { status: 400 })

    if (action === "delete") {
      await db.user.delete({ where: { id } })
    } else if (action === "disable") {
      await db.user.update({ where: { id }, data: { status: "DISABLED" } })
    } else if (action === "enable") {
      await db.user.update({ where: { id }, data: { status: "ACTIVE" } })
    } else if (action === "promote") {
      await db.user.update({ where: { id }, data: { role: "ADMIN" } })
    } else if (action === "demote") {
      await db.user.update({ where: { id }, data: { role: "USER" } })
    }
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
