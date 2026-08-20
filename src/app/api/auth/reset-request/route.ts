import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import crypto from "crypto"

export async function POST(req: Request) {
  try {
    const { email } = await req.json()
    if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 })
    const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } })
    // Always return ok to avoid user enumeration
    if (!user) return NextResponse.json({ ok: true })
    const token = crypto.randomBytes(32).toString("hex")
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30) // 30 min
    await db.passwordResetToken.create({
      data: { userId: user.id, token, expiresAt },
    })
    // In production, email this token. For dev, return it (controlled by env).
    if (process.env.APP_ENV === "development") {
      return NextResponse.json({ ok: true, token, dev: true })
    }
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
