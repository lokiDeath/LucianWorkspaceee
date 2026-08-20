// Creates the Treasury tables directly (matching prisma/schema.prisma).
// Used because `prisma db push` hangs in this environment; the SQL below is
// exactly what Prisma would generate, so a future push sees the DB in sync.
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

const statements = [
  `CREATE TABLE IF NOT EXISTS "TreasuryAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'SETUP_REQUIRED',
    "balance" REAL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "externalRef" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "TreasuryAccount_userId_kind_idx" ON "TreasuryAccount"("userId", "kind")`,
  `CREATE TABLE IF NOT EXISTS "AgentCapitalAllocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "pool" TEXT NOT NULL,
    "amount" REAL NOT NULL DEFAULT 0,
    "spent" REAL NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AgentCapitalAllocation_userId_pool_key" ON "AgentCapitalAllocation"("userId", "pool")`,
  `CREATE TABLE IF NOT EXISTS "TreasuryTransaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "actor" TEXT NOT NULL DEFAULT 'user',
    "type" TEXT NOT NULL,
    "pool" TEXT,
    "amount" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "reason" TEXT NOT NULL DEFAULT '',
    "approvalId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS "TreasuryTransaction_userId_createdAt_idx" ON "TreasuryTransaction"("userId", "createdAt")`,
];

(async () => {
  for (const sql of statements) {
    await p.$executeRawUnsafe(sql);
  }
  const tables = await p.$queryRawUnsafe(
    "SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE '%Treasury%' OR name LIKE '%Capital%')",
  );
  console.log("Created:", JSON.stringify(tables));
  await p.$disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
