import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"

// Weekly reset: clear trades and reset balance to $1000.
export async function POST() {
  try {
    const u = await requireUser()
    await db.trade.deleteMany({ where: { userId: u.id } })
    await db.userSettings.update({ where: { userId: u.id }, data: { tradingBalance: 1000 } })
    await db.activityLog.create({ data: { userId: u.id, action: "trading_weekly_reset" } })
    return NextResponse.json({ ok: true, balance: 1000 })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
