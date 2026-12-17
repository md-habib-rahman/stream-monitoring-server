const { sendEmail } = require("../alerts/emailService");
const { sendTelegram } = require("../alerts/telegramService");
const repository = require("./repository");

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function formatDuration(start, end) {
  const totalSeconds = Math.max(
    0,
    Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 1000),
  );
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [
    days ? `${days}d` : null,
    hours ? `${hours}h` : null,
    minutes ? `${minutes}m` : null,
    !days && !hours && !minutes ? `${seconds}s` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

function incidentText(incident, type) {
  const label =
    type === "recovered"
      ? "INFRASTRUCTURE RECOVERED"
      : type === "reminder"
        ? "OPEN CRITICAL INCIDENT REMINDER"
        : "INFRASTRUCTURE ALERT";
  const lines = [
    `<b>${label}</b>`,
    `Severity: <b>${escapeHtml(incident.severity.toUpperCase())}</b>`,
    `Target: ${escapeHtml(incident.target_name)}`,
    `Check: ${escapeHtml(incident.item_name)}`,
    `Incident: #${incident.id}`,
    `Opened: ${escapeHtml(new Date(incident.opened_at).toLocaleString())}`,
  ];
  if (type === "recovered") {
    lines.push(
      `Recovered: ${escapeHtml(new Date(incident.resolved_at).toLocaleString())}`,
      `Outage duration: <b>${escapeHtml(formatDuration(incident.opened_at, incident.resolved_at))}</b>`,
    );
  }
  if (incident.acknowledged_at) {
    lines.push(`Acknowledged by: ${escapeHtml(incident.acknowledged_by)}`);
  }
  return lines.join("\n");
}

function incidentEmailHtml(incident, type) {
  const heading =
    type === "recovered"
      ? "Infrastructure recovered"
      : type === "reminder"
        ? "Unacknowledged critical infrastructure incident"
        : "Infrastructure incident";
  const duration =
    type === "recovered"
      ? `<tr><td style="padding:10px;color:#64748b;">Outage duration</td><td style="padding:10px;font-weight:bold;">${escapeHtml(formatDuration(incident.opened_at, incident.resolved_at))}</td></tr>`
      : "";
  return `
    <div style="margin:0;background:#f1f5f9;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
      <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="padding:20px 24px;background:#12263a;color:#fff;">
          <h1 style="margin:0;font-size:21px;">${heading}</h1>
          <p style="margin:7px 0 0;color:#d4e0ea;">${escapeHtml(incident.severity.toUpperCase())} · Incident #${incident.id}</p>
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
          <tr><td style="padding:10px;color:#64748b;">Target</td><td style="padding:10px;font-weight:bold;">${escapeHtml(incident.target_name)}</td></tr>
          <tr><td style="padding:10px;color:#64748b;">Check</td><td style="padding:10px;">${escapeHtml(incident.item_name)}</td></tr>
          <tr><td style="padding:10px;color:#64748b;">Opened</td><td style="padding:10px;">${escapeHtml(new Date(incident.opened_at).toLocaleString())}</td></tr>
          ${type === "recovered" ? `<tr><td style="padding:10px;color:#64748b;">Recovered</td><td style="padding:10px;">${escapeHtml(new Date(incident.resolved_at).toLocaleString())}</td></tr>` : ""}
          ${duration}
        </table>
      </div>
    </div>`;
}

function createNotifier({
  emailSender = sendEmail,
  telegramSender = sendTelegram,
  notificationRepository = repository,
} = {}) {
  async function recordDelivery(incident, type, channel, succeeded) {
    try {
      await notificationRepository.recordNotification({
        incidentId: incident.id,
        itemId: incident.item_id,
        notificationType: type,
        channel,
        succeeded,
        error: succeeded ? null : `${channel} delivery failed`,
      });
    } catch (error) {
      console.error("[Infrastructure notification log failed]:", error);
    }
  }

  async function notifyIncident(incident, type) {
    const telegramOptions = type !== "recovered"
        ? {
            replyMarkup: {
              inline_keyboard: [
                [
                  {
                    text: "Acknowledge",
                    callback_data: `infra_ack:${incident.id}`,
                  },
                ],
              ],
            },
          }
        : {};

    const telegramSent = await telegramSender(
      incidentText(incident, type),
      telegramOptions,
    );
    await recordDelivery(incident, type, "telegram", telegramSent);

    if (incident.severity === "critical") {
      const emailSent = await emailSender(
        `[Infrastructure ${type}] ${incident.target_name} · ${incident.item_name}`,
        incidentEmailHtml(incident, type),
      );
      await recordDelivery(incident, type, "email", emailSent);
    }
  }

  return {
    notifyIncidentOpened: (incident) => notifyIncident(incident, "opened"),
    notifyIncidentRecovered: (incident) => notifyIncident(incident, "recovered"),
    notifyIncidentReminder: (incident) => notifyIncident(incident, "reminder"),
  };
}

module.exports = {
  formatDuration,
  createNotifier,
  ...createNotifier(),
};
