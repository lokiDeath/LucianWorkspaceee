// Creates the Investing tables directly (db push hangs in this environment;
// SQL matches prisma/schema.prisma exactly so Prisma stays in sync).
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

const statements = [
  `CREATE TABLE IF NOT EXISTS "Investment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "quantity" REAL NOT NULL DEFAULT 0,
    "avgCost" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'WATCHING',
    "thesis" TEXT NOT NULL DEFAULT '',
    "horizon" TEXT NOT NULL DEFAULT '',
    "invalidation" TEXT NOT NULL DEFAULT '',
    "reviewAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "Investment_userId_status_idx" ON "Investment"("userId", "status")`,
];

(async () => {
  for (const sql of statements) await p.$executeRawUnsafe(sql);
  const t = await p.$queryRawUnsafe(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='Investment'",
  );
  console.log("Created:", JSON.stringify(t));
  await p.$disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
