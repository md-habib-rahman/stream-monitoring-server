CREATE TABLE "channel_ping_results" (
    "id" BIGSERIAL NOT NULL,
    "channel_name" VARCHAR(255) NOT NULL,
    "ip_address" VARCHAR(253) NOT NULL,
    "status" VARCHAR(10) NOT NULL,
    "latency_ms" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "checked_at" TIMESTAMPTZ(6) NOT NULL,
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "remote_address" VARCHAR(45),

    CONSTRAINT "channel_ping_results_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "channel_ping_results"
  ADD CONSTRAINT "channel_ping_results_status_check"
  CHECK ("status" IN ('UP', 'DOWN')),
  ADD CONSTRAINT "channel_ping_results_latency_ms_check"
  CHECK ("latency_ms" >= 0);

CREATE INDEX "channel_ping_results_channel_time_idx"
  ON "channel_ping_results"("channel_name", "checked_at" DESC);
CREATE INDEX "channel_ping_results_ip_time_idx"
  ON "channel_ping_results"("ip_address", "checked_at" DESC);
CREATE INDEX "channel_ping_results_checked_at_idx"
  ON "channel_ping_results"("checked_at" DESC);
