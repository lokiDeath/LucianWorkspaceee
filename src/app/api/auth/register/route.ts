import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { hashPassword, isPasswordStrong } from "@/lib/password"
import { ensureSettings } from "@/lib/admin-seed"
import { z } from "zod"

const schema = z.object({
  email: z.string().email(),
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_]+$/, "Letters, numbers, underscore only"),
  password: z.string().min(8),
  name: z.string().optional(),
})

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 })
    }
    const { email, username, password, name } = parsed.data

    const pwCheck = isPasswordStrong(password)
    if (!pwCheck.ok) {
      return NextResponse.json({ error: pwCheck.reason }, { status: 400 })
    }

    const exists = await db.user.findFirst({
      where: { OR: [{ email: email.toLowerCase() }, { username }] },
    })
    if (exists) {
      return NextResponse.json({ error: "Email or username already taken" }, { status: 409 })
    }

    const passwordHash = await hashPassword(password)
    const user = await db.user.create({
      data: {
        email: email.toLowerCase(),
        username,
        passwordHash,
        name: name || username,
        role: "USER",
        status: "ACTIVE",
      },
    })
    await ensureSettings(user.id)
    await db.activityLog.create({ data: { userId: user.id, action: "register" } })

    return NextResponse.json({ ok: true, userId: user.id })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 })
  }
}
