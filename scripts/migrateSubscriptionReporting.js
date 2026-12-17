const path = require("node:path");
const {
  executeLegacyMigration,
  disconnectPrisma,
} = require("./executeLegacyMigration");

async function migrateSubscriptionReporting() {
  try {
    await executeLegacyMigration(
      path.join(
        __dirname,
        "..",
        "migrations",
        "20261123_subscription_reporting.sql",
      ),
    );
    console.log("Subscription reporting migration completed.");
  } catch (error) {
    console.error("Subscription reporting migration failed:", error);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

migrateSubscriptionReporting();
