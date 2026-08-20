import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { hashPassword, isPasswordStrong } from "@/lib/password"

export async function POST(req: Request) {
  try {
    const { token, password } = await req.json()
    if (!token || !password) return NextResponse.json({ error: "Token and password required" }, { status: 400 })
    const pwCheck = isPasswordStrong(password)
    if (!pwCheck.ok) return NextResponse.json({ error: pwCheck.reason }, { status: 400 })
    const rec = await db.passwordResetToken.findUnique({ where: { token } })
    if (!rec || rec.used || rec.expiresAt < new Date()) {
      return NextResponse.json({ error: "Token invalid or expired" }, { status: 400 })
    }
    const passwordHash = await hashPassword(password)
    await db.$transaction([
      db.user.update({ where: { id: rec.userId }, data: { passwordHash } }),
      db.passwordResetToken.update({ where: { id: rec.id }, data: { used: true } }),
    ])
    await db.activityLog.create({ data: { userId: rec.userId, action: "password_reset" } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
