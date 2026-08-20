// Quick check: list treasury-related tables in the SQLite DB.
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
p.$queryRawUnsafe(
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
)
  .then((r) => {
    console.log(JSON.stringify(r));
    return p.$disconnect();
  })
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
