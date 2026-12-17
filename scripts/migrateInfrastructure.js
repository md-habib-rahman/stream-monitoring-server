const path = require("node:path");
const {
  executeLegacyMigration,
  disconnectPrisma,
} = require("./executeLegacyMigration");

async function migrateInfrastructure() {
  try {
    await executeLegacyMigration(
      path.join(
        __dirname,
        "..",
        "migrations",
        "20261112_infrastructure_monitoring.sql",
      ),
    );
    console.log("Infrastructure monitoring migration completed.");
  } catch (error) {
    console.error("Infrastructure monitoring migration failed:", error);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

migrateInfrastructure();
