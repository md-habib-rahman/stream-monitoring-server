const express = require("express");
const net = require("node:net");
const authenticatedToken = require("../middleware/authMiddleware");
const repository = require("../infrastructure/channelPingRepository");

const router = express.Router();

function parseCheckedAt(value) {
  if (typeof value !== "string") return null;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) {
    const iso = value.replace(" ", "T") + "Z";
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeIp(value) {
  if (typeof value !== "string") return null;
  const ip = value.trim().replace(/^::ffff:/i, "");
  return net.isIP(ip) ? ip : null;
}

router.post("/ping-report", async (req, res) => {
  const body = req.body || {};
  const channel = typeof body.channel === "string" ? body.channel.trim() : "";
  const ip = typeof body.ip === "string" ? body.ip.trim() : "";
  const status = typeof body.status === "string" ? body.status.trim().toUpperCase() : "";
  const latency = Number(body.latency_ms);
  const checkedAt = parseCheckedAt(body.checked_at);

  if (!channel || channel.length > 255) {
    return res.status(400).json({ error: "channel is required and must be at most 255 characters" });
  }
  if (!ip || ip.length > 253 || net.isIP(ip) === 0) {
    return res.status(400).json({ error: "ip must be a valid IP address" });
  }
  if (!["UP", "DOWN"].includes(status)) {
    return res.status(400).json({ error: "status must be UP or DOWN" });
  }
  if (!Number.isFinite(latency) || latency < 0 || latency > 9999999.999) {
    return res.status(400).json({ error: "latency_ms must be a non-negative number" });
  }
  if (!checkedAt) {
    return res.status(400).json({ error: "checked_at must be a valid date" });
  }

  try {
    const bodySourceIp =
      body.source_ip ?? body.remote_ip ?? body.remote_address ?? null;
    let remoteAddress = normalizeIp(bodySourceIp);

    if (bodySourceIp != null && !remoteAddress) {
      return res.status(400).json({
        error: "source_ip must be a valid IPv4 or IPv6 address",
      });
    }

    remoteAddress =
      remoteAddress ||
      normalizeIp(req.ip) ||
      normalizeIp(req.socket?.remoteAddress) ||
      null;
    const created = await repository.recordChannelPing({
      channel_name: channel,
      ip_address: ip,
      status,
      latency_ms: latency,
      checked_at: checkedAt,
      remote_address: remoteAddress,
    });
    return res.status(201).json({
      id: created.id?.toString(),
      channel: channel,
      ip: ip,
      status,
      latency_ms: latency,
      checked_at: checkedAt.toISOString(),
      source_ip: remoteAddress,
    });
  } catch (error) {
    console.error("Failed to store channel ping result:", error);
    return res.status(500).json({ error: "Failed to store ping result" });
  }
});

router.get("/ping-results", authenticatedToken, async (req, res) => {
  const limit = Number(req.query.limit) || 100;
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
    return res.status(400).json({ error: "limit must be between 1 and 1000" });
  }
  const channelName =
    typeof req.query.channel === "string" ? req.query.channel.trim() : undefined;
  try {
    const rows = await repository.listChannelPingResults(limit, channelName);
    return res.json(
      rows.map((row) => ({
        id: row.id?.toString(),
        channel: row.channel_name,
        ip: row.ip_address,
        status: row.status,
        latency_ms: Number(row.latency_ms),
        checked_at: row.checked_at,
        received_at: row.received_at,
        remote_address: row.remote_address,
      })),
    );
  } catch (error) {
    console.error("Failed to load channel ping results:", error);
    return res.status(500).json({ error: "Failed to load ping results" });
  }
});

module.exports = router;
