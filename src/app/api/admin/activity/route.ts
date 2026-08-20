import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    await requireAdmin()
    const logs = await db.activityLog.findMany({
      take: 200,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { username: true, email: true } } },
    })
    return NextResponse.json({ logs })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}
