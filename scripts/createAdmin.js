require("dotenv").config();
const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");

async function createAdmin() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) {
    throw new Error("ADMIN_USERNAME and ADMIN_PASSWORD are required");
  }
  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters");
  }

  const hash = await bcrypt.hash(password, 10);
  await prisma.users.upsert({
    where: { username },
    update: { password_hash: hash, role: "SUPER_ADMIN", enabled: true },
    create: {
      username,
      password_hash: hash,
      role: "SUPER_ADMIN",
      enabled: true,
    },
  });
  console.log("Admin account is ready.");
}

createAdmin()
  .catch((error) => {
    console.error("Admin provisioning failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
