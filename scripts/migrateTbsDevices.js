const path = require("node:path");
const {
  executeLegacyMigration,
  disconnectPrisma,
} = require("./executeLegacyMigration");

async function migrateTbsDevices() {
  try {
    const migrationDirectory = path.join(__dirname, "..", "migrations");
    for (const migrationName of [
      "20261116_tbs_devices_and_mapping.sql",
      "20261117_tbs_channel_mappings.sql",
    ]) {
      await executeLegacyMigration(
        path.join(migrationDirectory, migrationName),
      );
      console.log(`${migrationName} completed.`);
    }
  } catch (error) {
    console.error("TBS devices and channel mapping migration failed:", error);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

migrateTbsDevices();
