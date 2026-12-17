const test = require("node:test");
const assert = require("node:assert/strict");
const prisma = require("../config/prisma");
const {
  getAllUsers,
  updateUserPassword,
  updateUserRole,
  updateUserEnabled,
  deleteUser,
} = require("../repositories/userRepository");

test("Prisma user repository lists users and increments password token version", async (t) => {
  const originalFindMany = prisma.users.findMany;
  const originalUpdateMany = prisma.users.updateMany;

  t.after(() => {
    prisma.users.findMany = originalFindMany;
    prisma.users.updateMany = originalUpdateMany;
  });

  const users = [
    { id: 1, username: "admin", role: "SUPER_ADMIN", enabled: true, created_at: new Date() },
  ];
  prisma.users.findMany = async (args) => {
    assert.deepEqual(args.orderBy, { username: "asc" });
    return users;
  };
  prisma.users.updateMany = async ({ where, data }) => {
    assert.equal(where.id, 7);
    assert.equal(data.password_hash, "hashed-password");
    assert.deepEqual(data.token_version, { increment: 1 });
    return { count: 1 };
  };

  assert.deepEqual(await getAllUsers(), users);
  assert.equal(await updateUserPassword(7, "hashed-password"), true);
});

test("Prisma SUPER_ADMIN transactions protect the last enabled administrator", async (t) => {
  const originalTransaction = prisma.$transaction;
  t.after(() => {
    prisma.$transaction = originalTransaction;
  });

  const transaction = {
    $executeRaw: async () => 1,
    users: {
      findUnique: async () => ({
        id: 1,
        role: "SUPER_ADMIN",
        enabled: true,
        username: "sole-admin",
      }),
      count: async () => 0,
      update: async () => { throw new Error("update should not run"); },
      delete: async () => { throw new Error("delete should not run"); },
    },
  };
  prisma.$transaction = async (operation) => operation(transaction);

  await assert.rejects(
    () => updateUserRole(1, "USER"),
    (error) => error.status === 409 &&
      /at least one super admin/i.test(error.message),
  );
  await assert.rejects(
    () => updateUserEnabled(1, false),
    (error) => error.status === 409,
  );
  await assert.rejects(
    () => deleteUser(1),
    (error) => error.status === 409,
  );
});
