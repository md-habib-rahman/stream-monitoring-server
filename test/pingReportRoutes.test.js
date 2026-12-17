const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const pingRouter = require("../routes/pingReportRoutes");

test("channel ping report accepts the shell script payload and stores it", async (t) => {
  const recorded = [];
  const router = require("../routes/pingReportRoutes");

  const originalRecord = router.recordChannelPing;
  const app = express();
  app.use(express.json());
  app.use("/api", pingRouter);

  const server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}/api/ping-report`;
  const invalid = await fetch(baseUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      channel: "SONY",
      ip: "not-an-ip",
      status: "UP",
      latency_ms: 12,
      checked_at: "2026-12-18 01:40:00",
    }),
  });
  assert.equal(invalid.status, 400);

  const liveRepository = require("../infrastructure/channelPingRepository");
  const originalRepositoryRecord = liveRepository.recordChannelPing;
  liveRepository.recordChannelPing = async (payload) => {
    recorded.push(payload);
    return { id: 42n, ...payload };
  };
  t.after(() => {
    liveRepository.recordChannelPing = originalRepositoryRecord;
  });

  const accepted = await fetch(baseUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      channel: "SONY",
      ip: "210.176.138.102",
      source_ip: "203.0.113.25",
      status: "UP",
      latency_ms: 12.345,
      checked_at: "2026-12-18 01:40:00",
    }),
  });
  assert.equal(accepted.status, 201);
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].channel_name, "SONY");
  assert.equal(recorded[0].ip_address, "210.176.138.102");
  assert.equal(recorded[0].status, "UP");
  assert.equal(recorded[0].latency_ms, 12.345);
  assert.equal(recorded[0].remote_address, "203.0.113.25");

  void originalRecord;
  void router;
});
