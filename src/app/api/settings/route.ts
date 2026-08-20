import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    const u = await requireUser()
    let s = await db.userSettings.findUnique({ where: { userId: u.id } })
    if (!s) s = await db.userSettings.create({ data: { userId: u.id } })
    return NextResponse.json({ settings: s })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}

export async function PUT(req: Request) {
  try {
    const u = await requireUser()
    const body = await req.json()
    const allowed = [
      "theme", "language", "sidebarCollapsed", "notifications", "emailAlerts",
      "vectorQuality", "vectorExportFmt", "vectorOptimize",
      "tradingBalance", "tradingRiskWarn", "tradingAutoReset",
      "newsLocation", "newsCategories",
      "translatorSrcLang", "translatorTgtLang",
      "featureVector", "featureTrading", "featureNews", "featureTranslator",
      "featureChess", "featureKnowledge", "featureWorkspace",
    ]
    const data: any = {}
    for (const k of allowed) {
      if (k in body) data[k] = body[k]
    }
    let s = await db.userSettings.findUnique({ where: { userId: u.id } })
    if (!s) {
      s = await db.userSettings.create({ data: { userId: u.id, ...data } })
    } else {
      s = await db.userSettings.update({ where: { userId: u.id }, data })
    }
    return NextResponse.json({ settings: s })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
