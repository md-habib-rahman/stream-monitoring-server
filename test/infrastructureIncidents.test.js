const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const axios = require("axios");
const repository = require("../infrastructure/repository");
const { createNotifier } = require("../infrastructure/notifier");
const infrastructureRouter = require("../routes/infrastructureRoutes");

const incident = {
  id: 12,
  item_id: 7,
  severity: "critical",
  opened_at: "2026-11-27T10:00:00.000Z",
  resolved_at: "2026-11-27T10:30:00.000Z",
  target_name: "Edge Router",
  item_name: "ICMP availability",
};

test("critical incidents alert both channels and include a Telegram acknowledgement button", async () => {
  const telegramCalls = [];
  const emailCalls = [];
  const notificationLogs = [];
  const notifier = createNotifier({
    telegramSender: async (...args) => {
      telegramCalls.push(args);
      return true;
    },
    emailSender: async (...args) => {
      emailCalls.push(args);
      return true;
    },
    notificationRepository: {
      async recordNotification(entry) {
        notificationLogs.push(entry);
      },
    },
  });

  await notifier.notifyIncidentOpened(incident);

  assert.equal(telegramCalls.length, 1);
  assert.equal(emailCalls.length, 1);
  assert.equal(
    telegramCalls[0][1].replyMarkup.inline_keyboard[0][0].callback_data,
    "infra_ack:12",
  );
  assert.deepEqual(
    notificationLogs.map((entry) => entry.channel),
    ["telegram", "email"],
  );
});

test("warning notifications use Telegram only, and recovery includes duration", async () => {
  const telegramCalls = [];
  const emailCalls = [];
  const notifier = createNotifier({
    telegramSender: async (...args) => {
      telegramCalls.push(args);
      return true;
    },
    emailSender: async (...args) => {
      emailCalls.push(args);
      return true;
    },
    notificationRepository: { async recordNotification() {} },
  });

  await notifier.notifyIncidentOpened({ ...incident, severity: "warning" });
  assert.equal(emailCalls.length, 0);
  assert.equal(
    telegramCalls[0][1].replyMarkup.inline_keyboard[0][0].callback_data,
    "infra_ack:12",
  );

  await notifier.notifyIncidentRecovered(incident);
  assert.equal(telegramCalls[1][1].replyMarkup, undefined);
  assert.match(telegramCalls[1][0], /Outage duration: <b>30m<\/b>/);
  assert.match(emailCalls[0][1], /30m/);

  await notifier.notifyIncidentReminder(incident);
  assert.ok(telegramCalls[2][1].replyMarkup);
  assert.equal(emailCalls.length, 2);
});

test("Telegram webhook requires its secret and only acknowledges whitelisted users", async (t) => {
  const previousSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const previousAllowList = process.env.INFRA_TELEGRAM_ACK_USER_IDS;
  const originalPost = axios.post;
  const originalAcknowledge = repository.acknowledgeIncident;
  const originalLog = repository.recordNotification;
  const ackCalls = [];
  const apiCalls = [];

  process.env.TELEGRAM_WEBHOOK_SECRET = "test-webhook-secret";
  process.env.INFRA_TELEGRAM_ACK_USER_IDS = "555";
  axios.post = async (...args) => {
    apiCalls.push(args);
    return { data: { ok: true } };
  };
  repository.acknowledgeIncident = async (...args) => {
    ackCalls.push(args);
    return { id: 12, item_id: 7 };
  };
  repository.recordNotification = async () => {};

  const app = express();
  app.use(express.json());
  app.use("/api/infrastructure", infrastructureRouter);
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    axios.post = originalPost;
    repository.acknowledgeIncident = originalAcknowledge;
    repository.recordNotification = originalLog;
    if (previousSecret === undefined) delete process.env.TELEGRAM_WEBHOOK_SECRET;
    else process.env.TELEGRAM_WEBHOOK_SECRET = previousSecret;
    if (previousAllowList === undefined) {
      delete process.env.INFRA_TELEGRAM_ACK_USER_IDS;
    } else {
      process.env.INFRA_TELEGRAM_ACK_USER_IDS = previousAllowList;
    }
  });

  const url = `http://127.0.0.1:${server.address().port}/api/infrastructure/telegram/webhook`;
  const callback = (userId) => ({
    callback_query: {
      id: `callback-${userId}`,
      data: "infra_ack:12",
      from: { id: userId, first_name: "Support" },
      message: { chat: { id: 99 }, message_id: 101 },
    },
  });

  const badSecret = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-telegram-bot-api-secret-token": "wrong",
    },
    body: JSON.stringify(callback(555)),
  });
  assert.equal(badSecret.status, 403);

  const denied = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-telegram-bot-api-secret-token": "test-webhook-secret",
    },
    body: JSON.stringify(callback(999)),
  });
  assert.equal(denied.status, 200);
  assert.equal(ackCalls.length, 0);

  const accepted = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-telegram-bot-api-secret-token": "test-webhook-secret",
    },
    body: JSON.stringify(callback(555)),
  });
  assert.equal(accepted.status, 200);
  assert.equal(ackCalls.length, 1);
  assert.equal(ackCalls[0][0], "12");
  assert.match(ackCalls[0][1], /555/);
  assert.equal(apiCalls.length, 3);
});
