import { NextResponse } from "next/server"
import { ensureAdminUser, ensureFeatureFlags } from "@/lib/admin-seed"

// GET /api/seed — idempotently creates the initial admin user and feature flags.
// Safe to call multiple times.
export async function GET() {
  try {
    const admin = await ensureAdminUser()
    await ensureFeatureFlags()
    return NextResponse.json({
      ok: true,
      admin: { id: admin.id, username: admin.username, email: admin.email, role: admin.role },
      message: "Admin user ensured. Use the credentials from .env to log in.",
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message }, { status: 500 })
  }
}
