// scripts/seed-admin.js
//
// Run this ONCE after deploying to Vercel (or locally against your Neon DB)
// to create the initial admin user and feature flags.
//
// Usage:
//   DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" \
//   ADMIN_USERNAME="LUCIAN111" \
//   ADMIN_PASSWORD="1975@Death" \
//   ADMIN_EMAIL="admin@yourdomain.com" \
//   node scripts/seed-admin.js
//
// Or with .env loaded:
//   node scripts/seed-admin.js

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const db = new PrismaClient();

async function main() {
  const adminUsername = process.env.ADMIN_USERNAME || "LUCIAN111";
  const adminPassword = process.env.ADMIN_PASSWORD || "1975@Death";
  const adminEmail = process.env.ADMIN_EMAIL || "admin@luciancore.local";

  console.log("→ Seeding admin user:", adminUsername);
  console.log("→ Database:", process.env.DATABASE_URL ? process.env.DATABASE_URL.replace(/:[^:@]+@/, ":****@") : "(not set)");

  // 1. Find or create admin user
  const existing = await db.user.findFirst({
    where: {
      OR: [{ username: adminUsername }, { email: adminEmail }],
    },
  });

  if (existing) {
    console.log("  ✓ Admin user already exists, ensuring role=ADMIN & status=ACTIVE");
    await db.user.update({
      where: { id: existing.id },
      data: { role: "ADMIN", status: "ACTIVE" },
    });
    // Ensure settings exist
    const settings = await db.userSettings.findUnique({ where: { userId: existing.id } });
    if (!settings) {
      await db.userSettings.create({ data: { userId: existing.id } });
    }
    console.log("  ✓ Done. Admin id:", existing.id);
  } else {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const admin = await db.user.create({
      data: {
        username: adminUsername,
        email: adminEmail,
        passwordHash,
        name: "Lucian Administrator",
        role: "ADMIN",
        status: "ACTIVE",
      },
    });
    await db.userSettings.create({ data: { userId: admin.id } });
    console.log("  ✓ Created admin user. id:", admin.id);
  }

  // 2. Feature flags
  const flags = [
    { key: "vector_studio", label: "Core Vector Studio", enabled: true },
    { key: "paper_trading", label: "Paper Trading Simulator", enabled: true },
    { key: "news_intelligence", label: "News Intelligence Feed", enabled: true },
    { key: "floating_translator", label: "Floating Translator", enabled: true },
    { key: "chess_academy", label: "Chess Academy", enabled: true },
    { key: "knowledge_library", label: "Knowledge Library", enabled: true },
    { key: "personal_workspace", label: "Personal Knowledge Workspace", enabled: true },
  ];
  for (const f of flags) {
    const existing = await db.featureFlag.findUnique({ where: { key: f.key } });
    if (!existing) {
      await db.featureFlag.create({ data: f });
      console.log("  ✓ Created flag:", f.key);
    } else {
      console.log("  · Flag exists:", f.key, "(", existing.enabled ? "enabled" : "disabled", ")");
    }
  }

  console.log("\n✅ Seed complete. You can now sign in at your deployed URL with:");
  console.log("   Username:", adminUsername);
  console.log("   Password:", adminPassword);
}

main()
  .catch((e) => {
    console.error("✗ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
