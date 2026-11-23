const test = require("node:test");
const assert = require("node:assert/strict");
const { buildSubscriptionReport } = require("../subscriptions/report");

test("builds a report with daily, previous-day, and month-to-date counts", () => {
  const html = buildSubscriptionReport({
    report_date: "2026-11-23",
    current_count: 1250,
    previous_count: 1200,
    month_to_date_sum: 25000,
    records: [
      { date: "2026-11-22", count: 1200 },
      { date: "2026-11-23", count: 1250 },
    ],
  });

  assert.match(html, /Daily active subscriptions/);
  assert.match(html, /1,250/);
  assert.match(html, /1,200/);
  assert.match(html, /25,000/);
  assert.match(html, /2026-11-22/);
});

test("shows missing previous-day data without treating it as zero", () => {
  const html = buildSubscriptionReport({
    report_date: "2026-11-01",
    current_count: 40,
    previous_count: null,
    month_to_date_sum: 40,
    records: [{ date: "2026-11-01", count: 40 }],
  });

  assert.match(html, /Previous day · 2026-10-31/);
  assert.match(html, />No entry</);
});

test("uses responsive email-safe tables and handles an empty month", () => {
  const html = buildSubscriptionReport({
    report_date: "2026-11-01",
    current_count: 40,
    previous_count: null,
    month_to_date_sum: 40,
    records: [],
  });

  assert.match(html, /@media only screen and \(max-width: 600px\)/);
  assert.match(html, /class="summary-column"/);
  assert.match(html, /role="presentation"/);
  assert.doesNotMatch(html, /display:flex/);
  assert.match(html, /No daily entries recorded yet\./);
});
