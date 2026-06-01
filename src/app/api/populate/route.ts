import { NextRequest, NextResponse } from 'next/server';
import { discoverAllPolymarketTraders, discoverAndImportAll, bulkImportDiscoveredTraders } from '@/lib/polymarket/discovery';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

function isAuthorized(req: NextRequest): boolean {
  if (process.env.NODE_ENV !== 'production') return true;
  const authHeader = req.headers.get('authorization');
  const apiKeyValue = req.headers.get('x-api-key');
  return (
    authHeader === `Bearer ${process.env.CRON_SECRET}` ||
    apiKeyValue === process.env.CRON_SECRET
  );
}

/**
 * POST /api/populate
 * Full populate: mass discovery + import (all 11 categories).
 * Requires CRON_SECRET in production.
 */
export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const startTime = Date.now();
  logger.info('Starting full populate...');

  try {
    // ── Phase 1: Fast recent trades (discoverAndImportAll uses both recent + events) ──
    const fast = await discoverAndImportAll();
    logger.info({ fast }, 'Fast import done');

    // ── Phase 2: Deep category-aware discovery (all tags, no limits) ──
    const allTraders = await discoverAllPolymarketTraders({
      maxWallets: 50000,
      maxEventsPerTag: 100,
    });
    const deepImport = await bulkImportDiscoveredTraders(allTraders);
    logger.info({ deepImport }, 'Deep discovery import done');

    const totalInDb = await prisma.polymarketTrader.count();
    const unsynced = await prisma.polymarketTrader.count({
      where: { lastSyncedAt: { equals: new Date(0) } },
    });
    const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);

    return NextResponse.json({
      success: true,
      populate: {
        fastDiscovered: fast.discovered,
        fastImported: fast.imported,
        deepDiscovered: allTraders.length,
        deepImported: deepImport.imported,
        totalInDb,
        unsynced,
        elapsedSec: parseFloat(elapsedSec),
      },
      next: {
        action: 'Cron will sync all traders with TrustScores every 5 minutes.',
        manualSync: 'curl http://localhost:3000/api/cron/refresh-leaderboard',
      },
    });
  } catch (error) {
    logger.error({ error }, 'Populate failed');
    return NextResponse.json(
      { error: 'Populate failed', details: (error as Error).message },
      { status: 500 }
    );
  }
}