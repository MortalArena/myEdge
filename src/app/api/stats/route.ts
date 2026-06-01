import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { cacheGet, cacheSet } from '@/lib/cache';
import { isEngineRunning } from '@/lib/sync-engine';

export const dynamic = 'force-dynamic';

const CACHE_KEY = 'api:stats:global:v1';
const CACHE_TTL = 60;

export async function GET() {
  try {
    const cached = await cacheGet<Record<string, unknown>>(CACHE_KEY);
    if (cached) return NextResponse.json({ ...cached, cached: true });

    const [traderCount, tradeCount, predictionCount, lastSync] = await Promise.all([
      prisma.polymarketTrader.count(),
      prisma.polymarketTrade.count(),
      prisma.prediction.count(),
      prisma.polymarketTrader.findFirst({
        orderBy: { lastSyncedAt: 'desc' },
        select: { lastSyncedAt: true },
      }),
    ]);

    const payload = {
      traderCount,
      tradeCount,
      predictionCount,
      lastSyncedAt: lastSync?.lastSyncedAt?.toISOString() ?? null,
      syncEngineRunning: isEngineRunning(),
      platforms: ['polymarket', 'kalshi', 'manifold', 'predictit'],
    };

    await cacheSet(CACHE_KEY, payload, CACHE_TTL);
    return NextResponse.json({ ...payload, cached: false });
  } catch (error) {
    console.error('Stats API error:', error);
    return NextResponse.json({ error: 'Stats unavailable' }, { status: 500 });
  }
}
