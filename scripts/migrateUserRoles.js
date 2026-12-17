const path = require("node:path");
const {
  executeLegacyMigration,
  disconnectPrisma,
} = require("./executeLegacyMigration");

async function migrateUserRoles() {
  try {
    await executeLegacyMigration(
      path.join(__dirname, "..", "migrations", "20261110_user_roles.sql"),
    );
    console.log("User roles migration completed.");
  } catch (error) {
    console.error("User roles migration failed:", error);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

migrateUserRoles();
