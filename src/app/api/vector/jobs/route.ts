import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    const u = await requireUser()
    const jobs = await db.vectorJob.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true, fileName: true, sourceFormat: true, width: true, height: true,
        preset: true, quality: true, optimized: true, fileSize: true, createdAt: true,
      },
    })
    return NextResponse.json({ jobs })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}
