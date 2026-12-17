const path = require("node:path");
const {
  executeLegacyMigration,
  disconnectPrisma,
} = require("./executeLegacyMigration");

async function migrateChannelPings() {
  try {
    await executeLegacyMigration(
      path.join(
        __dirname,
        "..",
        "migrations",
        "20261218_channel_ping_results.sql",
      ),
    );
    console.log("Channel ping results migration completed.");
  } catch (error) {
    console.error("Channel ping results migration failed:", error);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

migrateChannelPings();
