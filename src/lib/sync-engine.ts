import { syncPolymarketTrader } from '@/lib/polymarket/leaderboard';
import { discoverAndImportFast } from '@/lib/polymarket/discovery';
import { refreshPrecomputedRankings } from '@/lib/intelligence/rankings';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

let isRunning = false;
let intervalId: ReturnType<typeof setInterval> | null = null;
let lastDiscoveryAt: number = 0;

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

  // Main sync loop — every 5 minutes (reduced to avoid rate limits)
  intervalId = setInterval(async () => {
    try {
      const now = Date.now();
      const discoveryInterval = 30 * 60 * 1000; // 30 minutes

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

      // Phase 2: Sync only 1 stale trader per cycle (very gentle)
      const staleThreshold = Date.now() - 60 * 60 * 1000; // 1 hour
      const stale = await prisma.polymarketTrader.findMany({
        where: {
          OR: [
            { lastSyncedAt: { lt: new Date(staleThreshold) } },
            { totalTrades: 0 },
          ],
        },
        take: Number(process.env.SYNC_TRADERS_PER_CYCLE || 5),
        orderBy: { lastSyncedAt: 'asc' },
      });

      if (stale.length > 0) {
        try {
          await syncPolymarketTrader(stale[0].proxyWallet, stale[0].categories);
          logger.info({ wallet: stale[0].proxyWallet.slice(0, 12) }, 'Engine: Synced 1 trader');
        } catch (e) {
          logger.warn({ e }, 'Engine: Trader sync failed');
        }
      }

      // Phase 3: Precompute rankings (every 2 min)
      if (Math.floor(now / 120000) % 1 === 0) {
        await refreshPrecomputedRankings();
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
