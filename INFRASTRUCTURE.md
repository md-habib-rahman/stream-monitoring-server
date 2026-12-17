# Infrastructure monitoring

The infrastructure UI is restricted to `SUPER_ADMIN`. The API uses the same
role restriction. The poller runs separately from the web/API process:

```sh
cd backend
npm run migrate:infrastructure
npm run migrate:infrastructure-incidents
pm2 start ecosystem.infra.config.cjs
pm2 save
```

Run the schema migrations once per database. Deploy/restart the API and rebuild
the frontend after applying them. The PM2 ecosystem file starts exactly one
poller instance; do not run multiple pollers against the same database.

## Checks and alerts

Checks include ICMP, TCP, HTTP(S), DNS, and TLS certificate validity. Each
check has an interval and configurable consecutive-failure/recovery thresholds.
Critical items notify Telegram and the existing alert-email list. Warning items
notify Telegram only. Recovery alerts include outage duration. Unacknowledged
critical incidents are reminded every 30 minutes by default.

Set these variables in the backend process environment:

| Variable | Purpose | Default |
| --- | --- | --- |
| `INFRA_POLL_INTERVAL_MS` | Poller scheduling interval | `1000` |
| `INFRA_MAX_CONCURRENCY` | Maximum simultaneous checks | `8` |
| `INFRA_CHECK_TIMEOUT_MS` | Per-check timeout | `5000` |
| `INFRA_CHECK_RESULT_RETENTION_DAYS` | Check-result retention | `7` |
| `INFRA_CRITICAL_REMINDER_MINUTES` | Unacknowledged critical reminder interval | `30` |
| `TELEGRAM_WEBHOOK_SECRET` | Authenticates Telegram webhook requests | Required for Telegram acknowledgement |
| `INFRA_TELEGRAM_ACK_USER_IDS` | Comma-separated Telegram user IDs allowed to acknowledge | Empty (nobody allowed) |

Telegram acknowledgement callbacks are received at
`https://<your-api-host>/api/infrastructure/telegram/webhook`. Configure this
HTTPS URL as the bot webhook with Telegram's `setWebhook` API and pass the same
value as `secret_token` that the backend uses for `TELEGRAM_WEBHOOK_SECRET`.
Keep the bot token and webhook secret private. The inline button does not grant
access by itself; the sender's numeric Telegram user ID must be in the allow
list.

## Testing without target hardware

Configure a monitored item first, then use its numeric item ID to trigger the
normal state, incident, notification, and recovery paths with simulated check
results:

```sh
npm run infra:simulate -- <item-id> down
npm run infra:simulate -- <item-id> up
```

The commands write check results and state to the database and send real
notifications. Use a test item and test recipients; pause the PM2 poller while
simulating to avoid real checks interleaving with the simulated sequence. The
no-argument `npm run infra:simulate` command still demonstrates the in-memory
state thresholds only.

SNMP checks, parent/child failure suppression, flap control, maintenance
windows, and watchdog monitoring remain outside this implementation. The
`thresholds` JSON field is retained for future metric policies; this release
alerts on check state transitions rather than evaluating metric thresholds.

## Prisma rollout

The backend uses Prisma ORM 7.10.1 with `@prisma/adapter-pg`. The generated
CommonJS client is written to `backend/generated/prisma/` and is loaded with
`tsx/cjs`. Run the following after a dependency install or schema change:

```sh
cd backend
npm install
npm run prisma:validate
npm run prisma:generate
npm test
```

Set `DATABASE_URL` in the backend environment. It must point to PostgreSQL
using a valid `postgresql://` connection string. `DB_SSL=true` enables the
existing adapter SSL configuration.

### Migration baseline

The existing database may contain tables and constraints created by hand-run
SQL migrations. `backend/prisma/migrations/0_init/migration.sql` is a reviewed
baseline representing the complete intended schema, including the infrastructure
incident tables and severity column. It was tested against a newly created
PostgreSQL database and passed a schema parity diff.

Do not run `prisma migrate deploy` against an existing database until the
baseline is reconciled. For an existing database:

1. Take and verify a PostgreSQL backup.
2. Run the existing missing infrastructure migration in the normal deployment
   window if `infra_incidents`, `infra_notification_log`, or
   `infra_monitored_items.severity` are absent.
3. Compare `prisma migrate diff --from-schema prisma/schema.prisma --to-config-datasource`
   and require `No difference detected`.
4. Mark `0_init` applied with `npx prisma migrate resolve --applied 0_init`.
5. Run `npm run prisma:migrate-status` and confirm no migrations are unapplied.

Do not run `prisma migrate deploy` before these baseline checks. Applying
`0_init` directly to the current configured database would attempt to recreate
existing tables and is unsafe.

For a fresh database or staging database created without the existing schema,
deploy the baseline normally:

```sh
cd backend
npx prisma migrate deploy
npm run prisma:migrate-status
npm run prisma:generate
```

## Channel ping report API

The remote shell monitor can POST one JSON object per channel to:

```text
POST /api/ping-report
Content-Type: application/json
```

Example payload:

```json
{
  "channel": "SONY",
  "ip": "210.176.138.102",
  "source_ip": "203.0.113.25",
  "status": "UP",
  "latency_ms": 12.345,
  "checked_at": "2026-12-18T01:45:00+06:00"
}
```

The endpoint validates IP addresses, `UP`/`DOWN` status, non-negative latency,
and a valid checked timestamp. Each successful request returns HTTP `201` and
writes a row to `channel_ping_results`, including the remote address.

Run the migration once, then configure and start the remote script:

```sh
cd backend
npm run migrate:channel-pings
npm start
```

On the remote server:

```sh
PING_API_URL=https://api.example.com/api/ping-report ./channel_ping.sh
```

Authenticated `ADMIN` or `SUPER_ADMIN` users can query recent results:

```text
GET /api/ping-results
GET /api/ping-results?channel=SONY&limit=100
```

Before production, run Prisma generate/validate, the backend test suite, live
read smoke tests, and infrastructure simulation on staging. Keep the poller
stopped while simulating. Confirm the deployed Node.js version satisfies
Prisma 7.10.1 requirements.

### Rollback

Application rollback should deploy the previous application artifact first,
then restore the database only if a migration changed data or an incompatible
schema. Prisma migration files are forward migrations; this project should not
use `prisma migrate reset` against shared or production data.

If a Prisma rollout fails before any migration is applied, stop deployments,
keep the previous application process running, and restore the previous
application artifact.

If a migration was applied but application behavior fails, restore the database
backup or run a separately reviewed compensating migration. Verify schema parity
and repository behavior before restarting the API and infrastructure poller.
