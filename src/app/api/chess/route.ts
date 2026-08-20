import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"
import { CHESS_LESSONS } from "@/lib/chess-data"

export async function GET() {
  await requireUser()
  return NextResponse.json({ lessons: CHESS_LESSONS })
}

export async function POST(req: Request) {
  try {
    const u = await requireUser()
    const { lessonId, completed, score, timeSpent } = await req.json()
    if (!lessonId) return NextResponse.json({ error: "Missing lessonId" }, { status: 400 })
    const scoreVal = typeof score === "number" ? score : null
    const timeVal = typeof timeSpent === "number" ? timeSpent : null
    const rec = await db.chessProgress.upsert({
      where: { userId_lessonId: { userId: u.id, lessonId: String(lessonId) } },
      create: {
        userId: u.id,
        lessonId: String(lessonId),
        lessonType: "lesson",
        completed: !!completed,
        score: scoreVal,
        timeSpent: timeVal,
      },
      update: { completed: !!completed, score: scoreVal, timeSpent: timeVal },
    })
    await db.activityLog.create({ data: { userId: u.id, action: "chess_lesson", metadata: lessonId } })
    return NextResponse.json({ progress: rec })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
