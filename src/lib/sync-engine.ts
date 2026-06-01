import { syncPolymarketTrader } from '@/lib/polymarket/leaderboard';
import { discoverAndImportFast } from '@/lib/polymarket/discovery';
import { refreshPrecomputedRankings } from '@/lib/intelligence/rankings';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

let isRunning = false;
let intervalId: ReturnType<typeof setInterval> | null = null;
let lastDiscoveryAt: number = 0;
let lastRankingRefreshAt: number = 0;

/**
 * Continuous Sync Engine
 *
 * Runs inside the Next.js server process.
 * - Discovers new traders every 5 minutes
 * - Syncs stale trader scores every 60 seconds
 * - Precomputes rankings every 2 minutes
 *
 * Call startEngine() once on server startup.
 */
export function startEngine() {
  if (isRunning) {
    logger.info('Sync engine already running');
    return;
  }

  isRunning = true;
  logger.info('Starting continuous Polymarket sync engine...');

  // Main sync loop — every 60 seconds
  intervalId = setInterval(async () => {
    try {
      const now = Date.now();
      const discoveryInterval = 30 * 60 * 1000; // 30 minutes
      const rankingRefreshInterval = 2 * 60 * 1000; // 2 minutes

      // Phase 1: Discover new traders (every 30 min)
      if (now - lastDiscoveryAt > discoveryInterval) {
        logger.info('Engine: Discovering new traders...');
        try {
          const discoveryBatch = Number(process.env.SYNC_DISCOVERY_BATCH || 50);
          const discovery = await discoverAndImportFast(discoveryBatch);
          logger.info(discovery, 'Engine: Discovery complete');
        } catch (e) {
          logger.warn({ e }, 'Engine: Discovery failed');
        }
        lastDiscoveryAt = now;
      }

      // Phase 2: Sync stale traders (batch processing)
      const staleThreshold = Date.now() - 60 * 60 * 1000; // 1 hour
      const syncBatch = Number(process.env.SYNC_TRADERS_PER_CYCLE || 5);
      const stale = await prisma.polymarketTrader.findMany({
        where: {
          OR: [
            { lastSyncedAt: { lt: new Date(staleThreshold) } },
            { totalTrades: 0 },
          ],
        },
        take: syncBatch,
        orderBy: { lastSyncedAt: 'asc' },
      });

      if (stale.length > 0) {
        try {
          // Process traders in parallel (up to 3 concurrent)
          const batchSize = 3;
          for (let i = 0; i < stale.length; i += batchSize) {
            const batch = stale.slice(i, i + batchSize);
            await Promise.all(
              batch.map(trader => syncPolymarketTrader(trader.proxyWallet, trader.categories))
            );
          }
          logger.info({ count: stale.length }, 'Engine: Synced traders');
        } catch (e) {
          logger.warn({ e }, 'Engine: Trader sync failed');
        }
      }

      // Phase 3: Precompute rankings (every 2 min) — FIXED condition
      if (now - lastRankingRefreshAt > rankingRefreshInterval) {
        try {
          await refreshPrecomputedRankings();
          lastRankingRefreshAt = now;
          logger.info('Engine: Rankings refreshed');
        } catch (e) {
          logger.warn({ e }, 'Engine: Ranking refresh failed');
        }
      }
    } catch (error) {
      logger.error({ error }, 'Engine: Sync loop error');
    }
  }, 60 * 1000); // Every 60 seconds

  logger.info('Sync engine started — running every 60s');
}

export function stopEngine() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  isRunning = false;
  logger.info('Sync engine stopped');
}

export function isEngineRunning() {
  return isRunning;
}
