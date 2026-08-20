import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    const u = await requireUser()
    const logs = await db.activityLog.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
      take: 25,
    })
    return NextResponse.json({ logs })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}
