const prisma = require("../config/prisma");

async function createCommandLog({
  tbsDeviceId,
  tbsDeviceName,
  channelId,
  mappingLabel,
  mid,
  mod,
  requestedBy,
}) {
  return prisma.tbs_command_log.create({
    data: {
      tbs_device_id: tbsDeviceId,
      tbs_device_name: tbsDeviceName,
      channel_id: channelId ?? null,
      mapping_label: mappingLabel ?? null,
      tbs_mid: mid,
      tbs_mod: mod,
      command: "kill",
      requested_by: requestedBy,
    },
    select: { id: true },
  });
}

async function completeCommandLog(id, { status, resultSummary, errorSummary }) {
  try {
    await prisma.tbs_command_log.update({
      where: { id },
      data: {
        status,
        result_summary: resultSummary ?? null,
        error_summary: errorSummary ?? null,
        completed_at: new Date(),
      },
    });
  } catch (error) {
    if (error?.code === "P2025") {
      throw new Error(`TBS command log entry not found: ${id}`);
    }
    throw error;
  }
}

module.exports = {
  createCommandLog,
  completeCommandLog,
};
