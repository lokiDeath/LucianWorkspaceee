import { db } from "@/lib/db"
import { hashPassword } from "@/lib/password"

export async function ensureAdminUser() {
  const adminUsername = process.env.ADMIN_USERNAME || "LUCIAN111"
  const adminPassword = process.env.ADMIN_PASSWORD || "1975@Death"
  const adminEmail = process.env.ADMIN_EMAIL || "admin@luciancore.local"

  const existing = await db.user.findFirst({
    where: {
      OR: [{ username: adminUsername }, { email: adminEmail }],
    },
  })

  if (existing) {
    // Ensure existing admin has ADMIN role and is ACTIVE
    if (existing.role !== "ADMIN" || existing.status !== "ACTIVE") {
      await db.user.update({
        where: { id: existing.id },
        data: { role: "ADMIN", status: "ACTIVE" },
      })
    }
    // Ensure settings exist
    await ensureSettings(existing.id)
    return existing
  }

  const passwordHash = await hashPassword(adminPassword)
  const admin = await db.user.create({
    data: {
      username: adminUsername,
      email: adminEmail,
      passwordHash,
      name: "Lucian Administrator",
      role: "ADMIN",
      status: "ACTIVE",
    },
  })
  await ensureSettings(admin.id)
  return admin
}

export async function ensureSettings(userId: string) {
  const existing = await db.userSettings.findUnique({ where: { userId } })
  if (!existing) {
    await db.userSettings.create({ data: { userId } })
  }
}

export async function ensureFeatureFlags() {
  const flags = [
    { key: "vector_studio", label: "Core Vector Studio", enabled: true },
    { key: "paper_trading", label: "Paper Trading Simulator", enabled: true },
    { key: "news_intelligence", label: "News Intelligence Feed", enabled: true },
    { key: "floating_translator", label: "Floating Translator", enabled: true },
    { key: "chess_academy", label: "Chess Academy", enabled: true },
    { key: "knowledge_library", label: "Knowledge Library", enabled: true },
    { key: "personal_workspace", label: "Personal Knowledge Workspace", enabled: true },
  ]
  for (const f of flags) {
    const existing = await db.featureFlag.findUnique({ where: { key: f.key } })
    if (!existing) {
      await db.featureFlag.create({ data: f })
    }
  }
}
