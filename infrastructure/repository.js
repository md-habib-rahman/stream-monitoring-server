const prisma = require("../config/prisma");
const { advanceState } = require("./stateEngine");

function numberId(value) {
  return typeof value === "bigint" ? Number(value) : value;
}

function formatTarget(target) {
  if (!target) return null;
  return {
    ...target,
    id: numberId(target.id),
    parent_target_id: target.parent_target_id == null
      ? null
      : numberId(target.parent_target_id),
  };
}

function formatItem(item, state) {
  if (!item) return null;
  return {
    id: numberId(item.id),
    target_id: numberId(item.target_id),
    name: item.name,
    check_type: item.check_type,
    check_config: item.check_config,
    interval_seconds: item.interval_seconds,
    failure_threshold: item.failure_threshold,
    success_threshold: item.success_threshold,
    thresholds: item.thresholds,
    enabled: item.enabled,
    severity: item.severity,
    created_at: item.created_at,
    updated_at: item.updated_at,
    state: state?.state || "UNKNOWN",
    consecutive_failures: state?.consecutive_failures || 0,
    consecutive_successes: state?.consecutive_successes || 0,
    last_checked_at: state?.last_checked_at || null,
    state_changed_at: state?.state_changed_at || null,
    latency_ms: state?.latency_ms || null,
    last_error: state?.last_error || null,
  };
}

async function listTargets() {
  const targets = await prisma.infra_targets.findMany({
    include: {
      infra_monitored_items: {
        include: { infra_current_state: true },
        orderBy: { name: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  return targets.map((target) => ({
    ...formatTarget(target),
    monitored_items: target.infra_monitored_items.map((item) =>
      formatItem(item, item.infra_current_state),
    ),
  }));
}

async function getTargetDetails(id) {
  const target = await prisma.infra_targets.findUnique({
    where: { id: BigInt(id) },
  });
  if (!target) return null;

  const items = await prisma.infra_monitored_items.findMany({
    where: { target_id: BigInt(id) },
    include: { infra_current_state: true },
    orderBy: { name: "asc" },
  });
  const itemIds = items.map((item) => item.id);

  const history = await prisma.$queryRaw`
    SELECT
      r.item_id,
      date_trunc('hour', r.checked_at) AS bucket_at,
      COUNT(*)::integer AS checks,
      COUNT(*) FILTER (WHERE r.succeeded)::integer AS successes,
      COUNT(*) FILTER (WHERE NOT r.succeeded)::integer AS failures,
      ROUND(AVG(r.latency_ms))::integer AS average_latency_ms
    FROM infra_check_results r
    JOIN infra_monitored_items i ON i.id = r.item_id
    WHERE i.target_id = ${BigInt(id)}
      AND r.checked_at >= NOW() - INTERVAL '24 hours'
    GROUP BY r.item_id, date_trunc('hour', r.checked_at)
    ORDER BY bucket_at DESC, r.item_id
    LIMIT 2000
  `;

  const recentResults = await prisma.infra_check_results.findMany({
    where: {
      infra_monitored_items: { target_id: BigInt(id) },
    },
    orderBy: { checked_at: "desc" },
    take: 100,
  });

  let incidents = [];
  try {
    incidents = await prisma.infra_incidents.findMany({
      where: { item_id: { in: itemIds } },
      orderBy: { opened_at: "desc" },
      take: 100,
    });
  } catch (error) {
    if (error?.code !== "P2021") throw error;
  }

  return {
    ...formatTarget(target),
    monitored_items: items.map((item) => formatItem(item, item.infra_current_state)),
    history: history.map((row) => ({
      ...row,
      item_id: numberId(row.item_id),
    })),
    recent_results: recentResults.map((row) => ({
      ...row,
      id: numberId(row.id),
      item_id: numberId(row.item_id),
    })),
    incidents: incidents.map((incident) => ({
      ...incident,
      id: numberId(incident.id),
      item_id: numberId(incident.item_id),
    })),
  };
}

async function insertItem(client, targetId, item) {
  const created = await client.infra_monitored_items.create({
    data: {
      target_id: targetId,
      name: item.name,
      check_type: item.check_type,
      check_config: item.check_config,
      interval_seconds: item.interval_seconds,
      failure_threshold: item.failure_threshold,
      success_threshold: item.success_threshold,
      thresholds: item.thresholds,
      enabled: item.enabled,
      severity: item.severity,
    },
  });
  await client.infra_current_state.create({
    data: { item_id: created.id },
  });
  return created;
}

async function createTarget(target, item) {
  return prisma.$transaction(async (client) => {
    const created = await client.infra_targets.create({
      data: {
        name: target.name,
        target_type: target.target_type,
        address: target.address,
        vendor: target.vendor,
        group_name: target.group_name,
        parent_target_id: target.parent_target_id,
        enabled: target.enabled,
      },
    });
    if (item) await insertItem(client, created.id, item);
    return formatTarget(created);
  });
}

async function updateTarget(id, target) {
  try {
    const updated = await prisma.infra_targets.update({
      where: { id: BigInt(id) },
      data: {
        name: target.name,
        target_type: target.target_type,
        address: target.address,
        vendor: target.vendor,
        group_name: target.group_name,
        parent_target_id: target.parent_target_id,
        enabled: target.enabled,
        updated_at: new Date(),
      },
    });
    return formatTarget(updated);
  } catch (error) {
    if (error?.code === "P2025") return null;
    throw error;
  }
}

async function wouldCreateParentCycle(id, parentTargetId) {
  if (parentTargetId == null) return false;
  const rows = await prisma.$queryRaw`
    WITH RECURSIVE descendants(id) AS (
      SELECT id
      FROM infra_targets
      WHERE parent_target_id = ${BigInt(id)}
      UNION
      SELECT target.id
      FROM infra_targets target
      JOIN descendants child ON target.parent_target_id = child.id
    )
    SELECT EXISTS (
      SELECT 1 FROM descendants WHERE id = ${BigInt(parentTargetId)}
    ) AS creates_cycle
  `;
  return Boolean(rows[0]?.creates_cycle);
}

async function deleteTarget(id) {
  const result = await prisma.infra_targets.deleteMany({
    where: { id: BigInt(id) },
  });
  return result.count > 0;
}

async function createItem(targetId, item) {
  const created = await prisma.$transaction((client) =>
    insertItem(client, BigInt(targetId), item),
  );
  return {
    ...created,
    id: numberId(created.id),
    target_id: numberId(created.target_id),
  };
}

async function updateItem(id, item) {
  try {
    const updated = await prisma.infra_monitored_items.update({
      where: { id: BigInt(id) },
      data: {
        name: item.name,
        check_type: item.check_type,
        check_config: item.check_config,
        interval_seconds: item.interval_seconds,
        failure_threshold: item.failure_threshold,
        success_threshold: item.success_threshold,
        thresholds: item.thresholds,
        enabled: item.enabled,
        severity: item.severity,
        updated_at: new Date(),
      },
    });
    return {
      ...updated,
      id: numberId(updated.id),
      target_id: numberId(updated.target_id),
    };
  } catch (error) {
    if (error?.code === "P2025") return null;
    throw error;
  }
}

async function deleteItem(id) {
  const result = await prisma.infra_monitored_items.deleteMany({
    where: { id: BigInt(id) },
  });
  return result.count > 0;
}

async function getEnabledItems() {
  const items = await prisma.infra_monitored_items.findMany({
    where: {
      enabled: true,
      infra_targets: { enabled: true },
    },
    include: {
      infra_targets: true,
      infra_current_state: true,
    },
    orderBy: { id: "asc" },
  });
  return items.map((item) => ({
    id: numberId(item.id),
    target_id: numberId(item.target_id),
    name: item.name,
    check_type: item.check_type,
    check_config: item.check_config,
    interval_seconds: item.interval_seconds,
    failure_threshold: item.failure_threshold,
    success_threshold: item.success_threshold,
    thresholds: item.thresholds,
    severity: item.severity,
    last_checked_at: item.infra_current_state?.last_checked_at || null,
    target_name: item.infra_targets.name,
    address: item.infra_targets.address,
    target_enabled: item.infra_targets.enabled,
  }));
}

async function getItemForSimulation(id) {
  const item = await prisma.infra_monitored_items.findUnique({
    where: { id: BigInt(id) },
    include: { infra_targets: true },
  });
  if (!item) return null;
  return {
    id: numberId(item.id),
    target_id: numberId(item.target_id),
    name: item.name,
    severity: item.severity,
    failure_threshold: item.failure_threshold,
    success_threshold: item.success_threshold,
    target_name: item.infra_targets.name,
  };
}

async function recordCheck(item, result, checkedAt = new Date()) {
  return prisma.$transaction(async (transaction) => {
    await transaction.infra_current_state.upsert({
      where: { item_id: BigInt(item.id) },
      create: { item_id: BigInt(item.id) },
      update: {},
    });
    const rows = await transaction.$queryRaw`
      SELECT * FROM infra_current_state
      WHERE item_id = ${BigInt(item.id)}
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) throw new Error(`Infrastructure state not found for item ${item.id}`);

    const next = advanceState(
      {
        state: row.state,
        consecutiveFailures: row.consecutive_failures,
        consecutiveSuccesses: row.consecutive_successes,
        stateChangedAt: row.state_changed_at,
      },
      result,
      {
        failureThreshold: item.failure_threshold,
        successThreshold: item.success_threshold,
      },
      checkedAt,
    );

    await transaction.infra_check_results.create({
      data: {
        item_id: BigInt(item.id),
        checked_at: checkedAt,
        succeeded: result.succeeded,
        latency_ms: result.latencyMs ?? null,
        observed_value: result.observedValue || {},
        error: result.error || null,
      },
    });
    await transaction.infra_current_state.update({
      where: { item_id: BigInt(item.id) },
      data: {
        state: next.state,
        consecutive_failures: next.consecutiveFailures,
        consecutive_successes: next.consecutiveSuccesses,
        last_checked_at: next.lastCheckedAt,
        state_changed_at: next.stateChangedAt,
        latency_ms: next.latencyMs,
        last_error: next.lastError,
      },
    });

    let incidentEvent = null;
    if (next.transition?.currentState === "DOWN") {
      const existing = await transaction.infra_incidents.findFirst({
        where: { item_id: BigInt(item.id), resolved_at: null },
      });
      if (!existing) {
        const incident = await transaction.infra_incidents.create({
          data: {
            item_id: BigInt(item.id),
            severity: item.severity || "critical",
            opened_at: checkedAt,
          },
        });
        incidentEvent = {
          type: "opened",
          incident: {
            ...incident,
            id: numberId(incident.id),
            item_id: numberId(incident.item_id),
            item_name: item.name,
            target_name: item.target_name,
          },
        };
      }
    } else if (next.transition?.currentState === "UP") {
      const incident = await transaction.infra_incidents.findFirst({
        where: { item_id: BigInt(item.id), resolved_at: null },
      });
      if (incident) {
        const recovered = await transaction.infra_incidents.update({
          where: { id: incident.id },
          data: { resolved_at: checkedAt },
        });
        incidentEvent = {
          type: "recovered",
          incident: {
            ...recovered,
            id: numberId(recovered.id),
            item_id: numberId(recovered.item_id),
            item_name: item.name,
            target_name: item.target_name,
          },
        };
      }
    }
    return { ...next, incidentEvent };
  });
}

async function listOpenIncidents(limit = 100) {
  try {
    const incidents = await prisma.infra_incidents.findMany({
      where: { resolved_at: null },
      include: {
        infra_monitored_items: {
          include: {
            infra_targets: true,
            infra_current_state: true,
          },
        },
      },
      take: limit,
    });
    return incidents
      .sort((a, b) =>
        (a.severity === "critical" ? 0 : 1) - (b.severity === "critical" ? 0 : 1)
        || a.opened_at - b.opened_at,
      )
      .map((incident) => ({
        id: numberId(incident.id),
        item_id: numberId(incident.item_id),
        severity: incident.severity,
        opened_at: incident.opened_at,
        acknowledged_by: incident.acknowledged_by,
        acknowledged_at: incident.acknowledged_at,
        resolved_at: incident.resolved_at,
        item_name: incident.infra_monitored_items.name,
        target_id: numberId(incident.infra_monitored_items.target_id),
        target_name: incident.infra_monitored_items.infra_targets.name,
        current_state: incident.infra_monitored_items.infra_current_state?.state || "UNKNOWN",
      }));
  } catch (error) {
    if (error?.code === "P2021") return [];
    throw error;
  }
}

async function listRecentNotifications(limit = 100) {
  try {
    const notifications = await prisma.infra_notification_log.findMany({
      include: {
        infra_monitored_items: { include: { infra_targets: true } },
      },
      orderBy: { created_at: "desc" },
      take: limit,
    });
    return notifications.map((log) => ({
      id: numberId(log.id),
      incident_id: log.incident_id == null ? null : numberId(log.incident_id),
      item_id: log.item_id == null ? null : numberId(log.item_id),
      notification_type: log.notification_type,
      channel: log.channel,
      succeeded: log.succeeded,
      error: log.error,
      created_at: log.created_at,
      item_name: log.infra_monitored_items?.name || null,
      target_name: log.infra_monitored_items?.infra_targets?.name || null,
    }));
  } catch (error) {
    if (error?.code === "P2021") return [];
    throw error;
  }
}

async function acknowledgeIncident(id, acknowledgedBy) {
  try {
    return await prisma.infra_incidents.updateMany({
      where: {
        id: BigInt(id),
        resolved_at: null,
        acknowledged_at: null,
      },
      data: {
        acknowledged_by: acknowledgedBy,
        acknowledged_at: new Date(),
      },
    }).then(async (result) => {
      if (result.count === 0) return null;
      return prisma.infra_incidents.findUnique({ where: { id: BigInt(id) } });
    });
  } catch (error) {
    if (error?.code === "P2021") return null;
    throw error;
  }
}

async function claimDueReminders(intervalMinutes) {
  try {
    const claimed = await prisma.$transaction(async (transaction) => {
      const rows = await transaction.$queryRaw`
        WITH due AS (
          SELECT id
          FROM infra_incidents
          WHERE severity = 'critical'
            AND resolved_at IS NULL
            AND acknowledged_at IS NULL
            AND opened_at <= NOW() - (${intervalMinutes}::integer * INTERVAL '1 minute')
            AND (
              last_reminded_at IS NULL
              OR last_reminded_at <= NOW() - (${intervalMinutes}::integer * INTERVAL '1 minute')
            )
          FOR UPDATE SKIP LOCKED
        ),
        claimed AS (
          UPDATE infra_incidents incident
          SET last_reminded_at = NOW()
          FROM due
          WHERE incident.id = due.id
          RETURNING incident.*
        )
        SELECT
          claimed.id, claimed.item_id, claimed.severity, claimed.opened_at,
          claimed.acknowledged_by, claimed.acknowledged_at, claimed.resolved_at,
          item.name AS item_name, item.target_id, target.name AS target_name
        FROM claimed
        JOIN infra_monitored_items item ON item.id = claimed.item_id
        JOIN infra_targets target ON target.id = item.target_id
      `;
      return rows;
    });
    return claimed.map((incident) => ({
      ...incident,
      id: numberId(incident.id),
      item_id: numberId(incident.item_id),
      target_id: incident.target_id == null ? null : numberId(incident.target_id),
    }));
  } catch (error) {
    if (error?.code === "P2021") return [];
    throw error;
  }
}

async function recordNotification({
  incidentId,
  itemId,
  notificationType,
  channel,
  succeeded,
  error,
}) {
  await prisma.infra_notification_log.create({
    data: {
      incident_id: incidentId == null ? null : BigInt(incidentId),
      item_id: itemId == null ? null : BigInt(itemId),
      notification_type: notificationType,
      channel,
      succeeded,
      error: error || null,
    },
  });
}

async function pruneCheckResults(retentionDays) {
  const cutoff = new Date(Date.now() - retentionDays * 86400000);
  const result = await prisma.infra_check_results.deleteMany({
    where: { checked_at: { lt: cutoff } },
  });
  return result.count;
}

module.exports = {
  listTargets,
  getTargetDetails,
  createTarget,
  updateTarget,
  wouldCreateParentCycle,
  deleteTarget,
  createItem,
  updateItem,
  deleteItem,
  getEnabledItems,
  getItemForSimulation,
  recordCheck,
  listOpenIncidents,
  listRecentNotifications,
  acknowledgeIncident,
  claimDueReminders,
  recordNotification,
  pruneCheckResults,
};
