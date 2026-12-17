const test = require("node:test");
const assert = require("node:assert/strict");
const prisma = require("../config/prisma");
const {
  getAlertRecipients,
  addAlertRecipient,
  deleteAlertRecipient,
} = require("../repositories/alertRecipientRepository");

test("alert recipient repository preserves Prisma list and delete behavior", async (t) => {
  const originalFindMany = prisma.alert_email_recipients.findMany;
  const originalDeleteMany = prisma.alert_email_recipients.deleteMany;

  t.after(() => {
    prisma.alert_email_recipients.findMany = originalFindMany;
    prisma.alert_email_recipients.deleteMany = originalDeleteMany;
  });

  const recipients = [
    { id: 1, email: "alpha@example.com", created_at: new Date("2026-12-17T00:00:00Z") },
  ];
  prisma.alert_email_recipients.findMany = async (args) => {
    assert.deepEqual(args.orderBy, { email: "asc" });
    return recipients;
  };
  prisma.alert_email_recipients.deleteMany = async ({ where }) => ({
    count: where.id === 1 ? 1 : 0,
  });

  assert.deepEqual(await getAlertRecipients(), recipients);
  assert.equal(await deleteAlertRecipient(1), true);
  assert.equal(await deleteAlertRecipient(999), false);
});

test("alert recipient repository normalizes and rejects duplicate emails", async (t) => {
  const originalFindFirst = prisma.alert_email_recipients.findFirst;
  const originalCreate = prisma.alert_email_recipients.create;

  t.after(() => {
    prisma.alert_email_recipients.findFirst = originalFindFirst;
    prisma.alert_email_recipients.create = originalCreate;
  });

  prisma.alert_email_recipients.findFirst = async ({ where }) => (
    where.email === "duplicate@example.com" ? { id: 5 } : null
  );
  prisma.alert_email_recipients.create = async ({ data }) => ({
    id: 8,
    email: data.email,
    created_at: new Date("2026-12-17T00:00:00Z"),
  });

  assert.equal(await addAlertRecipient(" DUPLICATE@Example.com "), null);
  assert.deepEqual(await addAlertRecipient(" NEW@Example.com "), {
    id: 8,
    email: "new@example.com",
    created_at: new Date("2026-12-17T00:00:00Z"),
  });
});
