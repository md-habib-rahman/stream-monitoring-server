const prisma = require("../config/prisma");

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function parseDateOnly(value) {
  if (value instanceof Date) return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  if (typeof value !== "string") return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function subtractDays(date, days) {
  return new Date(date.getTime() - days * 86400000);
}

function getMonthStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

async function buildReportData(reportDate, includeUpdatedAt) {
  const previousDate = subtractDays(reportDate, 1);
  const monthStart = getMonthStart(reportDate);

  const [currentRow, previousRow, monthAggregate, records] = await prisma.$transaction([
    prisma.daily_subscription_counts.findUnique({
      where: { subscription_date: reportDate },
    }),
    prisma.daily_subscription_counts.findUnique({
      where: { subscription_date: previousDate },
    }),
    prisma.daily_subscription_counts.aggregate({
      where: {
        subscription_date: {
          gte: monthStart,
          lte: reportDate,
        },
      },
      _sum: { active_count: true },
      _count: { subscription_date: true },
    }),
    prisma.daily_subscription_counts.findMany({
      where: {
        subscription_date: {
          gte: monthStart,
          lte: reportDate,
        },
      },
      orderBy: { subscription_date: includeUpdatedAt ? "desc" : "asc" },
    }),
  ]);

  const reportRecords = records.map((record) => ({
    date: formatDate(record.subscription_date),
    count: record.active_count,
    ...(includeUpdatedAt ? { updated_at: record.updated_at } : {}),
  }));

  return {
    report_date: formatDate(reportDate),
    current_count: currentRow?.active_count ?? null,
    previous_count: previousRow?.active_count ?? null,
    month_to_date_sum: monthAggregate._sum.active_count ?? 0,
    ...(includeUpdatedAt
      ? { entries: Number(monthAggregate._count.subscription_date || 0) }
      : {}),
    records: reportRecords,
  };
}

async function getSummary() {
  const [today] = await prisma.$queryRaw`
    SELECT CURRENT_DATE::text AS report_date
  `;
  const reportDate = parseDateOnly(today.report_date);
  if (!reportDate) throw new Error("Unable to determine subscription report date");
  return buildReportData(reportDate, true);
}

async function saveCount(date, count) {
  const subscriptionDate = parseDateOnly(date);
  if (!subscriptionDate) throw new Error("Invalid subscription date");

  const result = await prisma.daily_subscription_counts.upsert({
    where: { subscription_date: subscriptionDate },
    update: { active_count: count, updated_at: new Date() },
    create: { subscription_date: subscriptionDate, active_count: count },
  });

  return {
    date: formatDate(result.subscription_date),
    count: result.active_count,
    updated_at: result.updated_at,
  };
}

async function getReportData(date) {
  const reportDate = parseDateOnly(date);
  if (!reportDate) throw new Error("Invalid subscription date");
  return buildReportData(reportDate, false);
}

async function getReportRecipients() {
  return prisma.subscription_report_recipients.findMany({
    select: { id: true, email: true, created_at: true },
    orderBy: { email: "asc" },
  });
}

async function addReportRecipient(email) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await prisma.subscription_report_recipients.findFirst({
    where: { email: normalizedEmail },
  });
  if (existing) return null;

  try {
    return await prisma.subscription_report_recipients.create({
      data: { email: normalizedEmail },
      select: { id: true, email: true, created_at: true },
    });
  } catch (error) {
    if (error?.code === "P2002") return null;
    throw error;
  }
}

async function updateReportRecipient(id, email) {
  try {
    return await prisma.subscription_report_recipients.update({
      where: { id },
      data: { email: email.trim().toLowerCase() },
      select: { id: true, email: true, created_at: true },
    });
  } catch (error) {
    if (error?.code === "P2025") return null;
    throw error;
  }
}

async function deleteReportRecipient(id) {
  const result = await prisma.subscription_report_recipients.deleteMany({
    where: { id },
  });
  return result.count > 0;
}

module.exports = {
  getSummary,
  saveCount,
  getReportData,
  getReportRecipients,
  addReportRecipient,
  updateReportRecipient,
  deleteReportRecipient,
};
