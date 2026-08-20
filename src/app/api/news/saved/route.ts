import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    const u = await requireUser()
    const saved = await db.savedArticle.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ saved })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}
