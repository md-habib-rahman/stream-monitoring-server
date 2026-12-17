const path = require("node:path");
const prisma = require("../config/prisma");
const {
  executeLegacyMigration,
  disconnectPrisma,
} = require("./executeLegacyMigration");

async function migrateAlertEmailRecipients() {
  try {
    const migrationPath = path.join(
      __dirname,
      "..",
      "migrations",
      "20261110_alert_email_recipients.sql",
    );
    await executeLegacyMigration(migrationPath);

    const recipients = [...new Set(
      (process.env.ALERT_EMAIL || "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    )];

    for (const email of recipients) {
      await prisma.alert_email_recipients.createMany({
        data: [{ email }],
        skipDuplicates: true,
      });
    }

    console.log(
      `Alert recipient migration completed; processed ${recipients.length} configured recipient(s).`,
    );
  } catch (error) {
    console.error("Alert recipient migration failed:", error);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

migrateAlertEmailRecipients();
