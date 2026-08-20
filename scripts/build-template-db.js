// Builds electron/resources/template.db — a pre-initialized SQLite database
// bundled into the desktop installer. On first launch, main.js copies it to
// AppData so the app starts with all tables ready and the default admin user.
//
// Strategy: copy the dev database (which has the complete schema + seeded
// admin), then wipe user-generated content so the template ships clean.
// (`prisma db push` hangs in this build environment, so we reuse dev.db.)
//
// Run before desktop builds: node scripts/build-template-db.js

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const devDb = path.join(root, "prisma", "dev.db");
const outDir = path.join(root, "electron", "resources");
const outFile = path.join(outDir, "template.db");

if (!fs.existsSync(devDb)) {
  console.error("[template-db] prisma/dev.db not found — run the app once first.");
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(devDb, outFile);

// Wipe user-generated content, keep: schema, admin user, settings, flags.
process.env.DATABASE_URL = `file:${outFile.replace(/\\/g, "/")}`;
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

(async () => {
  const wipeTables = [
    "Message", "Conversation", "AgentMemory", "AgentTask", "AgentTaskStep",
    "AgentApproval", "AuditLog", "Opportunity", "BusinessEntry", "Business",
    "TreasuryTransaction", "TreasuryAccount", "AgentCapitalAllocation",
    "Investment", "Trade", "Note", "Folder", "SavedArticle", "VectorJob",
    "ChessProgress", "KnowledgeProgress", "ActivityLog", "PasswordResetToken",
  ];
  for (const t of wipeTables) {
    await p.$executeRawUnsafe(`DELETE FROM "${t}"`).catch(() => undefined);
  }
  // Clear agent API keys so personal keys never ship inside the installer.
  await p.$executeRawUnsafe(
    `UPDATE "AgentSettings" SET "openrouterKey"=NULL,"openaiKey"=NULL,"anthropicKey"=NULL,"geminiKey"=NULL,"deepseekKey"=NULL,"enabled"=0`,
  ).catch(() => undefined);
  // Reset trading balance for all users.
  await p.$executeRawUnsafe(`UPDATE "UserSettings" SET "tradingBalance"=1000`).catch(() => undefined);
  // Compact the file.
  await p.$executeRawUnsafe(`VACUUM`);
  await p.$disconnect();
  const size = fs.statSync(outFile).size;
  console.log(`[template-db] done: ${outFile} (${Math.round(size / 1024)} KB)`);
})().catch((e) => {
  console.error("[template-db] failed:", e.message);
  process.exit(1);
});
