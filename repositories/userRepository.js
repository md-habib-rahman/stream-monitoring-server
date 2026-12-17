const prisma = require("../config/prisma");

async function getAllUsers() {
  return prisma.users.findMany({
    select: {
      id: true,
      username: true,
      role: true,
      enabled: true,
      created_at: true,
    },
    orderBy: { username: "asc" },
  });
}

async function createUser({ username, passwordHash, role }) {
  return prisma.users.create({
    data: {
      username,
      password_hash: passwordHash,
      role,
      enabled: true,
    },
    select: {
      id: true,
      username: true,
      role: true,
      enabled: true,
      created_at: true,
    },
  });
}

async function updateUserPassword(id, passwordHash) {
  const result = await prisma.users.updateMany({
    where: { id },
    data: {
      password_hash: passwordHash,
      token_version: { increment: 1 },
    },
  });

  return result.count > 0;
}

async function withSuperAdminLock(operation) {
  return prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(8402001)`;
    return operation(transaction);
  });
}

async function ensureAnotherSuperAdmin(transaction, userId) {
  const count = await transaction.users.count({
    where: {
      role: "SUPER_ADMIN",
      enabled: true,
      id: { not: userId },
    },
  });

  if (count === 0) {
    const error = new Error("At least one SUPER ADMIN account must remain active");
    error.status = 409;
    throw error;
  }
}

async function updateUserRole(id, role) {
  return withSuperAdminLock(async (transaction) => {
    const current = await transaction.users.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!current) return null;

    if (current.role === "SUPER_ADMIN" && role !== "SUPER_ADMIN") {
      await ensureAnotherSuperAdmin(transaction, id);
    }

    return transaction.users.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        username: true,
        role: true,
        enabled: true,
        created_at: true,
      },
    });
  });
}

async function updateUserEnabled(id, enabled) {
  return withSuperAdminLock(async (transaction) => {
    const current = await transaction.users.findUnique({
      where: { id },
      select: { id: true, role: true, enabled: true },
    });
    if (!current) return null;

    if (
      current.role === "SUPER_ADMIN" &&
      current.enabled !== false &&
      !enabled
    ) {
      await ensureAnotherSuperAdmin(transaction, id);
    }

    return transaction.users.update({
      where: { id },
      data: { enabled },
      select: {
        id: true,
        username: true,
        role: true,
        enabled: true,
        created_at: true,
      },
    });
  });
}

async function deleteUser(id) {
  return withSuperAdminLock(async (transaction) => {
    const current = await transaction.users.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!current) return false;

    if (current.role === "SUPER_ADMIN") {
      await ensureAnotherSuperAdmin(transaction, id);
    }

    await transaction.users.delete({ where: { id } });
    return true;
  });
}

module.exports = {
  getAllUsers,
  createUser,
  updateUserPassword,
  updateUserRole,
  updateUserEnabled,
  deleteUser,
};
