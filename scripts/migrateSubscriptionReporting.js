const fs = require("node:fs/promises");
const path = require("node:path");
const pool = require("../config/db");

async function migrateSubscriptionReporting() {
  try {
    const migrationPath = path.join(
      __dirname,
      "..",
      "migrations",
      "20261123_subscription_reporting.sql",
    );
    const migration = await fs.readFile(migrationPath, "utf8");
    await pool.query(migration);
    console.log("Subscription reporting migration completed.");
  } catch (error) {
    console.error("Subscription reporting migration failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrateSubscriptionReporting();
