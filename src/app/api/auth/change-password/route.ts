import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/session"
import { db } from "@/lib/db"
import { verifyPassword, hashPassword, isPasswordStrong } from "@/lib/password"

export async function POST(req: Request) {
  try {
    const u = await getCurrentUser()
    if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const { currentPassword, newPassword } = await req.json()
    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 })
    }
    const user = await db.user.findUnique({ where: { id: u.id } })
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
    const ok = await verifyPassword(currentPassword, user.passwordHash)
    if (!ok) return NextResponse.json({ error: "Current password incorrect" }, { status: 400 })

    const check = isPasswordStrong(newPassword)
    if (!check.ok) return NextResponse.json({ error: check.reason }, { status: 400 })

    const passwordHash = await hashPassword(newPassword)
    await db.user.update({ where: { id: user.id }, data: { passwordHash } })
    await db.activityLog.create({ data: { userId: user.id, action: "password_change" } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
