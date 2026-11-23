const pool = require("../config/db");

async function getSummary() {
  const result = await pool.query(`
    WITH today AS (
      SELECT CURRENT_DATE AS report_date
    )
    SELECT
      today.report_date::text AS report_date,
      current_day.active_count AS current_count,
      previous_day.active_count AS previous_count,
      COALESCE(month_counts.month_to_date_sum, 0) AS month_to_date_sum,
      COALESCE(month_counts.entries, 0)::integer AS entries,
      COALESCE(
        json_agg(
          json_build_object(
            'date', counts.subscription_date::text,
            'count', counts.active_count,
            'updated_at', counts.updated_at
          )
          ORDER BY counts.subscription_date DESC
        ) FILTER (WHERE counts.subscription_date IS NOT NULL),
        '[]'::json
      ) AS records
    FROM today
    LEFT JOIN daily_subscription_counts current_day
      ON current_day.subscription_date = today.report_date
    LEFT JOIN daily_subscription_counts previous_day
      ON previous_day.subscription_date = today.report_date - 1
    LEFT JOIN LATERAL (
      SELECT
        SUM(active_count) AS month_to_date_sum,
        COUNT(*) AS entries
      FROM daily_subscription_counts
      WHERE subscription_date >= date_trunc('month', today.report_date)::date
        AND subscription_date <= today.report_date
    ) month_counts ON TRUE
    LEFT JOIN daily_subscription_counts counts
      ON counts.subscription_date >= date_trunc('month', today.report_date)::date
      AND counts.subscription_date <= today.report_date
    GROUP BY
      today.report_date,
      current_day.active_count,
      previous_day.active_count,
      month_counts.month_to_date_sum,
      month_counts.entries
  `);

  return result.rows[0];
}

async function saveCount(date, count) {
  const result = await pool.query(
    `
    INSERT INTO daily_subscription_counts (subscription_date, active_count)
    VALUES ($1::date, $2)
    ON CONFLICT (subscription_date)
    DO UPDATE SET
      active_count = EXCLUDED.active_count,
      updated_at = NOW()
    RETURNING subscription_date::text AS date, active_count AS count, updated_at
    `,
    [date, count],
  );

  return result.rows[0];
}

async function getReportData(date) {
  const result = await pool.query(
    `
    WITH selected_date AS (
      SELECT $1::date AS report_date
    )
    SELECT
      selected_date.report_date::text AS report_date,
      current_day.active_count AS current_count,
      previous_day.active_count AS previous_count,
      COALESCE(month_counts.month_to_date_sum, 0) AS month_to_date_sum,
      COALESCE(
        json_agg(
          json_build_object(
            'date', counts.subscription_date::text,
            'count', counts.active_count
          )
          ORDER BY counts.subscription_date
        ) FILTER (WHERE counts.subscription_date IS NOT NULL),
        '[]'::json
      ) AS records
    FROM selected_date
    LEFT JOIN daily_subscription_counts current_day
      ON current_day.subscription_date = selected_date.report_date
    LEFT JOIN daily_subscription_counts previous_day
      ON previous_day.subscription_date = selected_date.report_date - 1
    LEFT JOIN LATERAL (
      SELECT SUM(active_count) AS month_to_date_sum
      FROM daily_subscription_counts
      WHERE subscription_date >= date_trunc('month', selected_date.report_date)::date
        AND subscription_date <= selected_date.report_date
    ) month_counts ON TRUE
    LEFT JOIN daily_subscription_counts counts
      ON counts.subscription_date >= date_trunc('month', selected_date.report_date)::date
      AND counts.subscription_date <= selected_date.report_date
    GROUP BY
      selected_date.report_date,
      current_day.active_count,
      previous_day.active_count,
      month_counts.month_to_date_sum
    `,
    [date],
  );

  return result.rows[0];
}

async function getReportRecipients() {
  const result = await pool.query(`
    SELECT id, email, created_at
    FROM subscription_report_recipients
    ORDER BY email
  `);
  return result.rows;
}

async function addReportRecipient(email) {
  const result = await pool.query(
    `
    INSERT INTO subscription_report_recipients (email)
    VALUES ($1)
    ON CONFLICT ((lower(email))) DO NOTHING
    RETURNING id, email, created_at
    `,
    [email],
  );
  return result.rows[0] || null;
}

async function updateReportRecipient(id, email) {
  const result = await pool.query(
    `
    UPDATE subscription_report_recipients
    SET email = $2
    WHERE id = $1
    RETURNING id, email, created_at
    `,
    [id, email],
  );
  return result.rows[0] || null;
}

async function deleteReportRecipient(id) {
  const result = await pool.query(
    `
    DELETE FROM subscription_report_recipients
    WHERE id = $1
    RETURNING id
    `,
    [id],
  );
  return result.rowCount > 0;
}

module.exports = {
  getSummary,
  saveCount,
  getReportData,
  getReportRecipients,
  addReportRecipient,
  updateReportRecipient,
  deleteReportRecipient,
};
