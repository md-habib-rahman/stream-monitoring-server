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

function formatCount(value) {
  return Number(value).toLocaleString("en-US");
}

function buildSubscriptionReport(data) {
  const previousDate = new Date(`${data.report_date}T00:00:00.000Z`);
  previousDate.setUTCDate(previousDate.getUTCDate() - 1);
  const previousDateLabel = previousDate.toISOString().slice(0, 10);
  const previousCount =
    data.previous_count == null ? "No entry" : formatCount(data.previous_count);
  const monthEntries = data.records.length
    ? data.records
        .map(
          ({ date, count }) => `
            <tr>
              <td style="padding:11px 12px;border-bottom:1px solid #e2e8f0;color:#334155;">${escapeHtml(date)}</td>
              <td style="padding:11px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;color:#0f172a;">${formatCount(count)}</td>
            </tr>`,
        )
        .join("")
    : `
        <tr>
          <td colspan="2" style="padding:18px 12px;text-align:center;color:#64748b;">No daily entries recorded yet.</td>
        </tr>`;

  return `
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="x-apple-disable-message-reformatting">
        <style>
          @media only screen and (max-width: 600px) {
            .email-outer { padding: 12px 8px !important; }
            .email-content { padding: 20px 16px !important; }
            .email-header { padding: 22px 18px !important; }
            .email-title { font-size: 21px !important; }
            .summary-column {
              display: block !important;
              width: 100% !important;
              padding: 0 0 10px !important;
            }
            .summary-column:last-child { padding-bottom: 0 !important; }
            .summary-value { font-size: 25px !important; }
          }
        </style>
      </head>
      <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background:#f1f5f9;">
          <tr>
            <td class="email-outer" align="center" style="padding:30px 12px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:680px;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
                <tr>
                  <td class="email-header" style="padding:24px 28px;background:#12263a;color:#ffffff;">
                    <p style="margin:0 0 7px;font-size:12px;line-height:18px;letter-spacing:1px;text-transform:uppercase;color:#b9c9d8;">Robi Wifi · Subscription report</p>
                    <h1 class="email-title" style="margin:0;font-size:24px;line-height:30px;font-weight:700;color:#ffffff;">Daily active subscriptions</h1>
                    <p style="margin:8px 0 0;font-size:14px;line-height:20px;color:#d4e0ea;">Report date: ${escapeHtml(data.report_date)}</p>
                  </td>
                </tr>
                <tr>
                  <td class="email-content" style="padding:24px 28px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 24px;">
                      <tr>
                        <td class="summary-column" width="33.33%" valign="top" style="width:33.33%;padding:0 6px 0 0;">
                          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #dbeafe;border-radius:10px;background:#eff6ff;">
                            <tr><td style="padding:15px 14px;">
                              <p style="margin:0;color:#475569;font-size:12px;line-height:17px;">Active count · ${escapeHtml(data.report_date)}</p>
                              <p class="summary-value" style="margin:8px 0 0;color:#0f172a;font-size:27px;line-height:32px;font-weight:700;">${formatCount(data.current_count)}</p>
                            </td></tr>
                          </table>
                        </td>
                        <td class="summary-column" width="33.33%" valign="top" style="width:33.33%;padding:0 3px;">
                          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;">
                            <tr><td style="padding:15px 14px;">
                              <p style="margin:0;color:#475569;font-size:12px;line-height:17px;">Previous day · ${escapeHtml(previousDateLabel)}</p>
                              <p class="summary-value" style="margin:8px 0 0;color:#0f172a;font-size:27px;line-height:32px;font-weight:700;">${previousCount}</p>
                            </td></tr>
                          </table>
                        </td>
                        <td class="summary-column" width="33.33%" valign="top" style="width:33.33%;padding:0 0 0 6px;">
                          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border:1px solid #ccfbf1;border-radius:10px;background:#f0fdfa;">
                            <tr><td style="padding:15px 14px;">
                              <p style="margin:0;color:#475569;font-size:12px;line-height:17px;">Month-to-date sum</p>
                              <p class="summary-value" style="margin:8px 0 0;color:#0f172a;font-size:27px;line-height:32px;font-weight:700;">${formatCount(data.month_to_date_sum)}</p>
                            </td></tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                    <h2 style="margin:0 0 10px;font-size:17px;line-height:23px;color:#0f172a;">Daily entries this month</h2>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;font-size:14px;">
                      <thead>
                        <tr style="background:#f8fafc;text-align:left;">
                          <th scope="col" style="padding:10px 12px;border-bottom:1px solid #cbd5e1;color:#475569;font-size:12px;text-transform:uppercase;letter-spacing:.3px;">Date</th>
                          <th scope="col" style="padding:10px 12px;border-bottom:1px solid #cbd5e1;text-align:right;color:#475569;font-size:12px;text-transform:uppercase;letter-spacing:.3px;">Active count</th>
                        </tr>
                      </thead>
                      <tbody>${monthEntries}</tbody>
                    </table>
                    <p style="margin:18px 0 0;color:#64748b;font-size:12px;line-height:18px;">The month-to-date sum adds the daily active-count snapshots recorded from the first of this month through the report date.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>`;
}

module.exports = { buildSubscriptionReport };
