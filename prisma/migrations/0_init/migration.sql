-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "alert_email_recipients" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alert_email_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channel_events" (
    "id" SERIAL NOT NULL,
    "channel_id" INTEGER NOT NULL,
    "event_type" VARCHAR(50) NOT NULL,
    "previous_status" VARCHAR(20),
    "current_status" VARCHAR(20),
    "bitrate" INTEGER,
    "message" TEXT,
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "channel_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channel_tbs_mappings" (
    "id" BIGSERIAL NOT NULL,
    "channel_id" INTEGER NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "tbs_device_id" VARCHAR(64) NOT NULL,
    "tbs_mid" VARCHAR(128) NOT NULL,
    "tbs_mod" VARCHAR(16) NOT NULL DEFAULT 'cdn',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "channel_tbs_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channels" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "url" TEXT NOT NULL,
    "broadcaster" VARCHAR(100),
    "location" VARCHAR(100),
    "category" VARCHAR(100),
    "owner_team" VARCHAR(100),
    "priority" VARCHAR(20) DEFAULT 'normal',
    "min_bitrate" INTEGER DEFAULT 1500,
    "logo_url" TEXT,
    "enabled" BOOLEAN DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "preview_url" TEXT,

    CONSTRAINT "channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_subscription_counts" (
    "subscription_date" DATE NOT NULL,
    "active_count" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_subscription_counts_pkey" PRIMARY KEY ("subscription_date")
);

-- CreateTable
CREATE TABLE "infra_check_results" (
    "id" BIGSERIAL NOT NULL,
    "item_id" BIGINT NOT NULL,
    "checked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "succeeded" BOOLEAN NOT NULL,
    "latency_ms" INTEGER,
    "observed_value" JSONB NOT NULL DEFAULT '{}',
    "error" TEXT,

    CONSTRAINT "infra_check_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "infra_current_state" (
    "item_id" BIGINT NOT NULL,
    "state" VARCHAR(12) NOT NULL DEFAULT 'UNKNOWN',
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "consecutive_successes" INTEGER NOT NULL DEFAULT 0,
    "last_checked_at" TIMESTAMPTZ(6),
    "state_changed_at" TIMESTAMPTZ(6),
    "latency_ms" INTEGER,
    "last_error" TEXT,

    CONSTRAINT "infra_current_state_pkey" PRIMARY KEY ("item_id")
);

-- CreateTable
CREATE TABLE "infra_monitored_items" (
    "id" BIGSERIAL NOT NULL,
    "target_id" BIGINT NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "check_type" VARCHAR(16) NOT NULL,
    "check_config" JSONB NOT NULL DEFAULT '{}',
    "interval_seconds" INTEGER NOT NULL DEFAULT 60,
    "failure_threshold" SMALLINT NOT NULL DEFAULT 3,
    "success_threshold" SMALLINT NOT NULL DEFAULT 2,
    "thresholds" JSONB NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "severity" VARCHAR(12) NOT NULL DEFAULT 'critical',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "infra_monitored_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "infra_incidents" (
    "id" BIGSERIAL NOT NULL,
    "item_id" BIGINT NOT NULL,
    "severity" VARCHAR(12) NOT NULL,
    "opened_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledged_by" VARCHAR(160),
    "acknowledged_at" TIMESTAMPTZ(6),
    "resolved_at" TIMESTAMPTZ(6),
    "last_reminded_at" TIMESTAMPTZ(6),

    CONSTRAINT "infra_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "infra_notification_log" (
    "id" BIGSERIAL NOT NULL,
    "incident_id" BIGINT,
    "item_id" BIGINT,
    "notification_type" VARCHAR(24) NOT NULL,
    "channel" VARCHAR(12) NOT NULL,
    "succeeded" BOOLEAN NOT NULL,
    "error" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "infra_notification_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "infra_targets" (
    "id" BIGSERIAL NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "target_type" VARCHAR(32) NOT NULL,
    "address" VARCHAR(253) NOT NULL,
    "vendor" VARCHAR(100),
    "group_name" VARCHAR(120),
    "parent_target_id" BIGINT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "snmp_version" VARCHAR(8),
    "snmp_credentials_ciphertext" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "infra_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_report_recipients" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_report_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbs_command_log" (
    "id" BIGSERIAL NOT NULL,
    "tbs_device_id" VARCHAR(64) NOT NULL,
    "tbs_device_name" VARCHAR(120) NOT NULL,
    "channel_id" INTEGER,
    "tbs_mid" VARCHAR(128) NOT NULL,
    "tbs_mod" VARCHAR(16) NOT NULL,
    "command" VARCHAR(16) NOT NULL,
    "requested_by" INTEGER,
    "status" VARCHAR(12) NOT NULL DEFAULT 'pending',
    "result_summary" TEXT,
    "error_summary" TEXT,
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "mapping_label" VARCHAR(120),

    CONSTRAINT "tbs_command_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbs_devices" (
    "id" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "host" VARCHAR(2048) NOT NULL,
    "credentials_ciphertext" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbs_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" VARCHAR(20) DEFAULT 'USER',
    "enabled" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "token_version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "channel_tbs_mappings_device_idx" ON "channel_tbs_mappings"("tbs_device_id", "tbs_mod", "tbs_mid");

-- CreateIndex
CREATE UNIQUE INDEX "channel_tbs_mappings_channel_id_label_key" ON "channel_tbs_mappings"("channel_id", "label");

-- CreateIndex
CREATE UNIQUE INDEX "channel_tbs_mappings_channel_id_tbs_device_id_tbs_mod_tbs_m_key" ON "channel_tbs_mappings"("channel_id", "tbs_device_id", "tbs_mod", "tbs_mid");

-- CreateIndex
CREATE INDEX "infra_check_results_item_time_idx" ON "infra_check_results"("item_id", "checked_at" DESC);

-- CreateIndex
CREATE INDEX "infra_check_results_time_idx" ON "infra_check_results"("checked_at");

-- CreateIndex
CREATE INDEX "infra_monitored_items_due_idx" ON "infra_monitored_items"("enabled", "interval_seconds");

-- CreateIndex
CREATE INDEX "infra_monitored_items_target_idx" ON "infra_monitored_items"("target_id");

-- CreateIndex
CREATE UNIQUE INDEX "infra_monitored_items_target_name_unique" ON "infra_monitored_items"("target_id", "name");

-- CreateIndex
CREATE INDEX "infra_incidents_item_history_idx" ON "infra_incidents"("item_id", "opened_at" DESC);

-- CreateIndex
CREATE INDEX "infra_notification_log_incident_idx" ON "infra_notification_log"("incident_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "infra_notification_log_created_at_idx" ON "infra_notification_log"("created_at" DESC);

-- CreateIndex
CREATE INDEX "infra_targets_enabled_idx" ON "infra_targets"("enabled", "name");

-- CreateIndex
CREATE INDEX "tbs_command_log_channel_time_idx" ON "tbs_command_log"("channel_id", "requested_at" DESC);

-- CreateIndex
CREATE INDEX "tbs_command_log_device_time_idx" ON "tbs_command_log"("tbs_device_id", "requested_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- AddForeignKey
ALTER TABLE "channel_events" ADD CONSTRAINT "channel_events_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "channel_tbs_mappings" ADD CONSTRAINT "channel_tbs_mappings_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "channel_tbs_mappings" ADD CONSTRAINT "channel_tbs_mappings_tbs_device_id_fkey" FOREIGN KEY ("tbs_device_id") REFERENCES "tbs_devices"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "infra_check_results" ADD CONSTRAINT "infra_check_results_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "infra_monitored_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "infra_current_state" ADD CONSTRAINT "infra_current_state_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "infra_monitored_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "infra_monitored_items" ADD CONSTRAINT "infra_monitored_items_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "infra_targets"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "infra_incidents" ADD CONSTRAINT "infra_incidents_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "infra_monitored_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "infra_notification_log" ADD CONSTRAINT "infra_notification_log_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "infra_incidents"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "infra_notification_log" ADD CONSTRAINT "infra_notification_log_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "infra_monitored_items"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "infra_targets" ADD CONSTRAINT "infra_targets_parent_target_id_fkey" FOREIGN KEY ("parent_target_id") REFERENCES "infra_targets"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tbs_command_log" ADD CONSTRAINT "tbs_command_log_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tbs_command_log" ADD CONSTRAINT "tbs_command_log_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Preserve PostgreSQL check constraints that Prisma introspection cannot represent
ALTER TABLE "alert_email_recipients"
  ADD CONSTRAINT "alert_email_recipients_email_format_check"
  CHECK ("email" = lower("email") AND "email" ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');

CREATE UNIQUE INDEX "alert_email_recipients_email_unique"
  ON "alert_email_recipients" (lower("email"));

ALTER TABLE "channel_tbs_mappings"
  ADD CONSTRAINT "channel_tbs_mappings_label_check" CHECK (length(btrim("label")) > 0),
  ADD CONSTRAINT "channel_tbs_mappings_tbs_mid_check" CHECK (length(btrim("tbs_mid")) > 0),
  ADD CONSTRAINT "channel_tbs_mappings_tbs_mod_check"
    CHECK ("tbs_mod" IN ('cdn', 'mpi', 'srt', 'tus', 'pus', 'out'));

ALTER TABLE "daily_subscription_counts"
  ADD CONSTRAINT "daily_subscription_counts_active_count_check" CHECK ("active_count" >= 0);

ALTER TABLE "infra_check_results"
  ADD CONSTRAINT "infra_check_results_latency_ms_check"
  CHECK ("latency_ms" IS NULL OR "latency_ms" >= 0);

ALTER TABLE "infra_current_state"
  ADD CONSTRAINT "infra_current_state_consecutive_failures_check" CHECK ("consecutive_failures" >= 0),
  ADD CONSTRAINT "infra_current_state_consecutive_successes_check" CHECK ("consecutive_successes" >= 0),
  ADD CONSTRAINT "infra_current_state_latency_ms_check" CHECK ("latency_ms" IS NULL OR "latency_ms" >= 0),
  ADD CONSTRAINT "infra_current_state_state_check" CHECK ("state" IN ('UNKNOWN', 'UP', 'DOWN'));

ALTER TABLE "infra_monitored_items"
  ADD CONSTRAINT "infra_monitored_items_check_type_check"
    CHECK ("check_type" IN ('icmp', 'tcp', 'http', 'dns', 'tls')),
  ADD CONSTRAINT "infra_monitored_items_failure_threshold_check"
    CHECK ("failure_threshold" BETWEEN 1 AND 20),
  ADD CONSTRAINT "infra_monitored_items_icmp_interval_check"
    CHECK ("check_type" <> 'icmp' OR ("interval_seconds" BETWEEN 20 AND 30)),
  ADD CONSTRAINT "infra_monitored_items_interval_seconds_check"
    CHECK ("interval_seconds" BETWEEN 10 AND 86400),
  ADD CONSTRAINT "infra_monitored_items_success_threshold_check"
    CHECK ("success_threshold" BETWEEN 1 AND 20),
  ADD CONSTRAINT "infra_monitored_items_severity_check"
    CHECK ("severity" IN ('critical', 'warning'));

ALTER TABLE "infra_targets"
  ADD CONSTRAINT "infra_targets_snmp_version_check"
    CHECK ("snmp_version" IS NULL OR "snmp_version" IN ('v2c', 'v3')),
  ADD CONSTRAINT "infra_targets_target_type_check"
    CHECK ("target_type" IN ('router', 'switch', 'server', 'service', 'other'));

ALTER TABLE "infra_incidents"
  ADD CONSTRAINT "infra_incidents_severity_check"
    CHECK ("severity" IN ('critical', 'warning')),
  ADD CONSTRAINT "infra_incidents_acknowledgement_pair_check"
    CHECK (("acknowledged_by" IS NULL) = ("acknowledged_at" IS NULL));

CREATE UNIQUE INDEX "infra_incidents_one_open_per_item_idx"
  ON "infra_incidents"("item_id")
  WHERE "resolved_at" IS NULL;

CREATE INDEX "infra_incidents_opened_at_idx"
  ON "infra_incidents"("opened_at" DESC)
  WHERE "resolved_at" IS NULL;

ALTER TABLE "infra_notification_log"
  ADD CONSTRAINT "infra_notification_log_notification_type_check"
    CHECK ("notification_type" IN ('opened', 'recovered', 'reminder', 'acknowledged')),
  ADD CONSTRAINT "infra_notification_log_channel_check"
    CHECK ("channel" IN ('telegram', 'email', 'dashboard'));

ALTER TABLE "subscription_report_recipients"
  ADD CONSTRAINT "subscription_report_recipients_email_format_check"
  CHECK ("email" = lower("email") AND "email" ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');

CREATE UNIQUE INDEX "subscription_report_recipients_email_unique"
  ON "subscription_report_recipients" (lower("email"));

ALTER TABLE "tbs_command_log"
  ADD CONSTRAINT "tbs_command_log_command_check" CHECK ("command" = 'kill'),
  ADD CONSTRAINT "tbs_command_log_status_check"
    CHECK ("status" IN ('pending', 'succeeded', 'failed'));

ALTER TABLE "tbs_devices"
  ADD CONSTRAINT "tbs_devices_id_check"
  CHECK ("id" ~ '^[a-zA-Z0-9][a-zA-Z0-9_-]*$');

ALTER TABLE "users"
  ADD CONSTRAINT "users_role_check"
  CHECK ("role" IN ('SUPER_ADMIN', 'ADMIN', 'USER'));
