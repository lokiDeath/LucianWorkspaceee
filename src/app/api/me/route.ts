import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  const u = await getCurrentUser()
  if (!u) return NextResponse.json({ user: null }, { status: 200 })
  const user = await db.user.findUnique({
    where: { id: u.id },
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      role: true,
      status: true,
      image: true,
      lastLoginAt: true,
      createdAt: true,
    },
  })
  if (!user) return NextResponse.json({ user: null })
  if (user.status !== "ACTIVE") return NextResponse.json({ user: null })
  const settings = await db.userSettings.findUnique({ where: { userId: user.id } })
  return NextResponse.json({ user, settings })
}
