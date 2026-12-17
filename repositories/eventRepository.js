const prisma = require("../config/prisma");

async function createEvent(event) {
  return prisma.channel_events.create({
    data: {
      channel_id: event.channel_id,
      event_type: event.event_type,
      previous_status: event.previous_status,
      current_status: event.current_status,
      bitrate: event.bitrate,
      message: event.message,
    },
  });
}

async function getEvents(page = 1, limit = 50, filters = {}) {
  const offset = (page - 1) * limit;

  const where = {};
  if (filters.channelId) where.channel_id = Number(filters.channelId);
  if (filters.status) where.current_status = filters.status;
  if (filters.from) {
    const from = new Date(filters.from);
    if (!Number.isNaN(from.getTime())) {
      where.created_at = { ...(where.created_at || {}), gte: from };
    }
  }
  if (filters.to) {
    const to = new Date(`${filters.to}T23:59:59`);
    if (!Number.isNaN(to.getTime())) {
      where.created_at = { ...(where.created_at || {}), lte: to };
    }
  }
  if (filters.location || filters.broadcaster) {
    where.channels = {};
    if (filters.location) where.channels.location = filters.location;
    if (filters.broadcaster) where.channels.broadcaster = filters.broadcaster;
  }

  const [events, total] = await prisma.$transaction([
    prisma.channel_events.findMany({
      where,
      include: {
        channels: {
          select: { name: true, location: true, broadcaster: true },
        },
      },
      orderBy: { created_at: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.channel_events.count({ where }),
  ]);

  return {
    events: events.map((event) => ({
      ...event,
      channel_name: event.channels?.name,
      location: event.channels?.location,
      broadcaster: event.channels?.broadcaster,
      channels: undefined,
    })),
    total,
  };
}

module.exports = {
  createEvent,
  getEvents,
};
