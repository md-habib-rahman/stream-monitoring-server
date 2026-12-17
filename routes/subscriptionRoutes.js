const express = require("express");
const authenticatedToken = require("../middleware/authMiddleware");
const requireRoles = require("../middleware/requireRoles");
const repository = require("../repositories/subscriptionRepository");
const { sendEmailToRecipients } = require("../alerts/emailService");
const { buildSubscriptionReport } = require("../subscriptions/report");

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
router.use(authenticatedToken, requireRoles("ADMIN", "SUPER_ADMIN"));

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function parseEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

router.get("/summary", async (req, res) => {
  try {
    res.json(await repository.getSummary());
  } catch (error) {
    console.error("Failed to load subscription summary:", error);
    res.status(500).json({ error: "Failed to load subscription summary" });
  }
});

router.put("/records", async (req, res) => {
  const { date, count } = req.body || {};
  if (!parseDate(date)) {
    return res.status(400).json({ error: "Enter a valid date in YYYY-MM-DD format" });
  }
  if (!parseCount(count)) {
    return res.status(400).json({ error: "Active subscription count must be a non-negative integer" });
  }

  try {
    await repository.saveCount(date, count);
  } catch (error) {
    console.error("Failed to save subscription count:", error);
    return res.status(500).json({ error: "Failed to save subscription count" });
  }

  try {
    const report = await repository.getReportData(date);
    const recipients = await repository.getReportRecipients();
    const emailSent =
      recipients.length > 0 &&
      (await sendEmailToRecipients(
        `Daily subscription report · ${report.report_date}`,
        buildSubscriptionReport(report),
        recipients.map(({ email }) => email),
      ));

    return res.json({
      record: { date: report.report_date, count: report.current_count },
      emailSent,
      emailWarning: emailSent ? null : "Report email was not sent to any recipients.",
    });
  } catch (error) {
    console.error("Subscription count saved, but report processing failed:", error);
    return res.status(500).json({
      error: "Count saved, but the report could not be processed",
    });
  }
});

router.get("/recipients", async (req, res) => {
  try {
    res.json(await repository.getReportRecipients());
  } catch (error) {
    console.error("Failed to load subscription report recipients:", error);
    res.status(500).json({ error: "Failed to load report recipients" });
  }
});

router.post("/recipients", requireRoles("SUPER_ADMIN"), async (req, res) => {
  const email = parseEmail(req.body?.email);
  if (!email) return res.status(400).json({ error: "Enter a valid email address" });

  try {
    const recipient = await repository.addReportRecipient(email);
    if (!recipient) {
      return res.status(409).json({ error: "Email address is already listed" });
    }
    return res.status(201).json(recipient);
  } catch (error) {
    console.error("Failed to add subscription report recipient:", error);
    return res.status(500).json({ error: "Failed to add report recipient" });
  }
});

router.put(
  "/recipients/:id",
  requireRoles("SUPER_ADMIN"),
  async (req, res) => {
    const id = parseId(req.params.id);
    const email = parseEmail(req.body?.email);
    if (!id) return res.status(400).json({ error: "Invalid recipient ID" });
    if (!email) return res.status(400).json({ error: "Enter a valid email address" });

    try {
      const recipient = await repository.updateReportRecipient(id, email);
      if (!recipient) {
        return res.status(404).json({ error: "Report recipient not found" });
      }
      return res.json(recipient);
    } catch (error) {
      if (error.code === "23505" || error.code === "P2002") {
        return res.status(409).json({ error: "Email address is already listed" });
      }
      console.error("Failed to update subscription report recipient:", error);
      return res.status(500).json({ error: "Failed to update report recipient" });
    }
  },
);

router.delete(
  "/recipients/:id",
  requireRoles("SUPER_ADMIN"),
  async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid recipient ID" });

    try {
      const deleted = await repository.deleteReportRecipient(id);
      if (!deleted) {
        return res.status(404).json({ error: "Report recipient not found" });
      }
      return res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete subscription report recipient:", error);
      return res.status(500).json({ error: "Failed to delete report recipient" });
    }
  },
);

module.exports = router;
