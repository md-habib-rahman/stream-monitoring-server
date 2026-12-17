const prisma = require("../config/prisma");

async function getAlertRecipients() {
  return prisma.alert_email_recipients.findMany({
    select: {
      id: true,
      email: true,
      created_at: true,
    },
    orderBy: {
      email: "asc",
    },
  });
}

async function addAlertRecipient(email) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await prisma.alert_email_recipients.findFirst({
    where: { email: normalizedEmail },
    select: { id: true },
  });
  if (existing) return null;

  try {
    return await prisma.alert_email_recipients.create({
      data: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        created_at: true,
      },
    });
  } catch (error) {
    if (error?.code === "P2002") return null;
    throw error;
  }
}

async function deleteAlertRecipient(id) {
  const result = await prisma.alert_email_recipients.deleteMany({
    where: { id },
  });

  return result.count > 0;
}

module.exports = {
  getAlertRecipients,
  addAlertRecipient,
  deleteAlertRecipient,
};
