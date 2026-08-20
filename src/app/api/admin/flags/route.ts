import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"

export async function GET() {
  try {
    await requireAdmin()
    const flags = await db.featureFlag.findMany({ orderBy: { key: "asc" } })
    return NextResponse.json({ flags })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 401 })
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdmin()
    const { key, enabled } = await req.json()
    if (!key || typeof enabled !== "boolean") {
      return NextResponse.json({ error: "Missing key or enabled" }, { status: 400 })
    }
    const flag = await db.featureFlag.update({ where: { key }, data: { enabled } })
    return NextResponse.json({ flag })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
