const fs = require("node:fs/promises");
const prisma = require("../config/prisma");

async function executeLegacyMigration(migrationPath) {
  const migration = await fs.readFile(migrationPath, "utf8");
  await prisma.$executeRawUnsafe(migration);
}

async function disconnectPrisma() {
  await prisma.$disconnect();
}

module.exports = {
  executeLegacyMigration,
  disconnectPrisma,
};
