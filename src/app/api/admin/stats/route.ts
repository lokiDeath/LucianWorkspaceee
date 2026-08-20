import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    await requireAdmin()
    const [userCount, activeUsers, disabledUsers, admins] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { status: "ACTIVE" } }),
      db.user.count({ where: { status: "DISABLED" } }),
      db.user.count({ where: { role: "ADMIN" } }),
    ])
    const [trades, notes, savedArticles, translations, vectorJobs] = await Promise.all([
      db.trade.count(),
      db.note.count(),
      db.savedArticle.count(),
      db.translation.count(),
      db.vectorJob.count(),
    ])
    const recentLogins = await db.user.count({
      where: { lastLoginAt: { gte: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7) } },
    })
    return NextResponse.json({
      users: userCount,
      activeUsers,
      disabledUsers,
      admins,
      recentLogins,
      trades,
      notes,
      savedArticles,
      translations,
      vectorJobs,
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}
