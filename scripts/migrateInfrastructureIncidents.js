const path = require("node:path");
const {
  executeLegacyMigration,
  disconnectPrisma,
} = require("./executeLegacyMigration");

async function migrateInfrastructureIncidents() {
  try {
    await executeLegacyMigration(
      path.join(
        __dirname,
        "..",
        "migrations",
        "20261127_infrastructure_incidents.sql",
      ),
    );
    console.log("Infrastructure incidents migration completed.");
  } catch (error) {
    console.error("Infrastructure incidents migration failed:", error);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

migrateInfrastructureIncidents();
