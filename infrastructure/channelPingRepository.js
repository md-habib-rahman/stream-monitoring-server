const prisma = require("../config/prisma");

async function recordChannelPing(payload) {
  return prisma.channel_ping_results.create({
    data: payload,
  });
}

async function listChannelPingResults(limit = 100, channelName) {
  return prisma.channel_ping_results.findMany({
    where: channelName ? { channel_name: channelName } : undefined,
    orderBy: { checked_at: "desc" },
    take: limit,
  });
}

module.exports = {
  recordChannelPing,
  listChannelPingResults,
};
