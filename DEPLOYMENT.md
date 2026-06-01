# Deployment & Data Scale

## Environment

Copy `.env.example` to `.env` and set:

- `DATABASE_URL` — PostgreSQL (required for thousands of traders / millions of trades)
- `REDIS_URL` — recommended for cache and BullMQ
- `CRON_SECRET` — protects populate/sync APIs in production
- `TELEGRAM_BOT_TOKEN` + `TELEGRAM_WEBHOOK_SECRET`

## Bulk data ingest (thousands of wallets)

```bash
pnpm docker:up          # Postgres + Redis
pnpm db:push
pnpm dev                # starts sync engine in-process

# One-time mass discovery (dev or with CRON_SECRET in prod):
curl -X POST "http://localhost:3000/api/populate" -H "Authorization: Bearer $CRON_SECRET"
curl -X POST "http://localhost:3000/api/leaderboard/populate?sync=200" -H "Authorization: Bearer $CRON_SECRET"
```

Tune background sync:

```env
SYNC_DISCOVERY_BATCH=100
SYNC_TRADERS_PER_CYCLE=10
```

## Health & stats

- `GET /api/health` — DB + Redis
- `GET /api/stats` — traderCount, tradeCount, predictionCount

## New separate repository

```powershell
powershell -ExecutionPolicy Bypass -File scripts\create-new-repo.ps1
```

Then push to a **new** GitHub repo (do not force-push to the old `trust` repo).

## Load test

```bash
k6 run load-tests/leaderboard.k6.js -e BASE_URL=http://localhost:3000
```
