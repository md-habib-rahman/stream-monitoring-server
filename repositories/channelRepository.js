const prisma = require("../config/prisma");

const CHANNEL_INCLUDE = {
  channel_tbs_mappings: {
    include: {
      tbs_devices: {
        select: { name: true },
      },
    },
    orderBy: [{ label: "asc" }, { id: "asc" }],
  },
};

function formatChannel(channel) {
  if (!channel) return null;
  const { channel_tbs_mappings, ...channelFields } = channel;
  return {
    ...channelFields,
    tbs_mappings: (channel_tbs_mappings || []).map((mapping) => ({
      id: mapping.id,
      label: mapping.label,
      tbs_device_id: mapping.tbs_device_id,
      tbs_device_name: mapping.tbs_devices?.name,
      tbs_mid: mapping.tbs_mid,
      tbs_mod: mapping.tbs_mod,
    })),
  };
}

async function getChannelByIdWithClient(client, id) {
  const channel = await client.channels.findUnique({
    where: { id: Number(id) },
    include: CHANNEL_INCLUDE,
  });
  return formatChannel(channel);
}

async function insertTbsMappings(client, channelId, mappings = []) {
  if (mappings.length === 0) return;
  await client.channel_tbs_mappings.createMany({
    data: mappings.map((mapping) => ({
      channel_id: channelId,
      label: mapping.label,
      tbs_device_id: mapping.tbs_device_id,
      tbs_mid: mapping.tbs_mid,
      tbs_mod: mapping.tbs_mod,
    })),
  });
}

async function getAllChannels() {
  const channels = await prisma.channels.findMany({
    include: CHANNEL_INCLUDE,
    orderBy: { name: "asc" },
  });
  return channels.map(formatChannel);
}

async function getEnabledChannels() {
  const channels = await prisma.channels.findMany({
    where: { enabled: true },
    include: CHANNEL_INCLUDE,
    orderBy: { name: "asc" },
  });
  return channels.map(formatChannel);
}

async function getChannelById(id) {
  return getChannelByIdWithClient(prisma, Number(id));
}

async function getTbsMappingForChannel({
  channelId,
  deviceId,
  mid,
  mod,
  label,
}) {
  return prisma.channel_tbs_mappings.findFirst({
    where: {
      channel_id: Number(channelId),
      tbs_device_id: deviceId,
      tbs_mid: mid,
      tbs_mod: mod,
      label,
    },
  });
}

async function createChannel(channel) {
  return prisma.$transaction(async (transaction) => {
    const created = await transaction.channels.create({
      data: {
        name: channel.name,
        url: channel.url,
        broadcaster: channel.broadcaster,
        location: channel.location,
        min_bitrate: channel.min_bitrate,
        logo_url: channel.logo_url,
        enabled: channel.enabled ?? true,
        priority: channel.priority ?? "normal",
        category: channel.category,
        owner_team: channel.owner_team,
        notes: channel.notes,
        preview_url: channel.preview_url,
      },
      select: { id: true },
    });
    await insertTbsMappings(transaction, created.id, channel.tbs_mappings);
    return getChannelByIdWithClient(transaction, created.id);
  });
}

async function updateChannel(id, channel, mappingsProvided = false) {
  const channelId = Number(id);
  return prisma.$transaction(async (transaction) => {
    const exists = await transaction.channels.findUnique({
      where: { id: channelId },
      select: { id: true },
    });
    if (!exists) return null;

    await transaction.channels.update({
      where: { id: channelId },
      data: {
        name: channel.name,
        url: channel.url,
        broadcaster: channel.broadcaster,
        location: channel.location,
        min_bitrate: channel.min_bitrate,
        logo_url: channel.logo_url,
        enabled: channel.enabled,
        priority: channel.priority,
        category: channel.category,
        owner_team: channel.owner_team,
        notes: channel.notes,
        preview_url: channel.preview_url,
        updated_at: new Date(),
      },
    });

    if (mappingsProvided) {
      await transaction.channel_tbs_mappings.deleteMany({
        where: { channel_id: channelId },
      });
      await insertTbsMappings(transaction, channelId, channel.tbs_mappings);
    }

    return getChannelByIdWithClient(transaction, channelId);
  });
}

async function setChannelEnabled(id, enabled) {
  const channelId = Number(id);
  const updated = await prisma.channels.updateMany({
    where: { id: channelId },
    data: { enabled, updated_at: new Date() },
  });
  if (updated.count === 0) return undefined;
  return getChannelById(channelId);
}

async function deleteChannel(id) {
  await prisma.channels.deleteMany({ where: { id: Number(id) } });
}

module.exports = {
  getAllChannels,
  getEnabledChannels,
  getChannelById,
  getTbsMappingForChannel,
  createChannel,
  updateChannel,
  setChannelEnabled,
  deleteChannel,
};
