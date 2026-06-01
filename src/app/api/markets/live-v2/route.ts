import { NextRequest, NextResponse } from 'next/server';
import { fetchAllActiveMarkets } from '@/lib/polymarket/full-fetcher';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

// In-memory cache (60s TTL for better performance)
let cache: { data: any[]; timestamp: number } | null = null;
const CACHE_TTL = 60_000;

interface OutMarket {
  id: string;
  question: string;
  yes_price: number;
  no_price: number;
  volume_24h: number;
  liquidity: number;
  txns: number;
  mcap: number;
  price_change_5m: number;
  price_change_1h: number;
  price_change_6h: number;
  price_change_24h: number;
  age_hours: number;
  traders: number;
  category: string;
  image_url: string | null;
  platform: string;
  url: string;
  conditionId?: string;
  slug?: string;
  whale_activity?: number; // Real data from top traders
  top_trader_edge?: number; // Real data from leaderboard
}

interface FeedbackMetrics {
  whale_activity: number;
  top_trader_edge: number;
  trader_count: number;
}

async function getMarketMetrics(conditionId: string): Promise<FeedbackMetrics> {
  try {
    // Get traders active in this market
    const trades = await prisma.polymarketTrade.findMany({
      where: { conditionId },
      select: { traderId: true, valueUsd: true },
      take: 100,
    });

    if (!trades.length) {
      return { whale_activity: 0, top_trader_edge: 0, trader_count: 0 };
    }

    // Calculate whale activity (large trades)
    const whaleThreshold = 50000; // $50k+
    const whaleTrades = trades.filter(t => Number(t.valueUsd) > whaleThreshold);
    const whale_activity = whaleTrades.length > 0 ? 1 : 0;

    // Get top trader edge (average PMI of traders in this market)
    const traderIds = [...new Set(trades.map(t => t.traderId))];
    const topTraders = await prisma.polymarketTrader.findMany({
      where: { id: { in: traderIds } },
      select: { masterPMI: true, edgeScore: true },
    });

    const avgEdge = topTraders.length > 0
      ? topTraders.reduce((sum, t) => sum + Number(t.edgeScore), 0) / topTraders.length
      : 0;

    return {
      whale_activity: whale_activity * 100,
      top_trader_edge: Math.min(100, avgEdge),
      trader_count: traderIds.length,
    };
  } catch (error) {
    logger.warn({ conditionId, error }, 'Failed to get market metrics');
    return { whale_activity: 0, top_trader_edge: 0, trader_count: 0 };
  }
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const reqCategory = url.searchParams.get('cat') || 'all';
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'));
    const pageSize = Math.min(200, parseInt(url.searchParams.get('limit') || '50'));
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();
    const marketId = url.searchParams.get('id') || null;
    const sortBy = url.searchParams.get('sortBy') || 'volume_24h';

    let allMarkets: OutMarket[] = [];

    // Check cache for common requests
    if (
      !search &&
      !marketId &&
      reqCategory === 'all' &&
      page === 1 &&
      cache &&
      Date.now() - cache.timestamp < CACHE_TTL
    ) {
      allMarkets = cache.data;
    } else {
      allMarkets = await fetchAllActiveMarkets(
        reqCategory !== 'all' ? reqCategory : undefined,
        100
      );

      // Enrich markets with real trader metrics (async, non-blocking)
      const enriched = await Promise.all(
        allMarkets.map(async (m) => {
          if (m.conditionId) {
            const metrics = await getMarketMetrics(m.conditionId);
            return {
              ...m,
              whale_activity: metrics.whale_activity,
              top_trader_edge: metrics.top_trader_edge,
            };
          }
          return m;
        })
      );

      allMarkets = enriched;

      if (!search && !marketId && reqCategory === 'all') {
        cache = { data: allMarkets, timestamp: Date.now() };
      }
    }

    // Filter by marketId
    if (marketId) {
      const found = allMarkets.find(m => m.id === marketId || m.slug === marketId);
      if (found) {
        return NextResponse.json({
          markets: [found],
          total: 1,
          page: 1,
          pageSize: 1,
          total_pages: 1,
          categories: { [found.category]: 1 },
          platforms: { polymarket: 1 },
          updated_at: new Date().toISOString(),
        });
      }
    }

    // Apply filters
    let filtered = allMarkets;
    if (search) {
      filtered = allMarkets.filter(
        m =>
          m.question.toLowerCase().includes(search) ||
          m.category.toLowerCase().includes(search)
      );
    } else if (reqCategory !== 'all') {
      filtered = allMarkets.filter(m => m.category === reqCategory);
    }

    // Sort by requested field
    const sortFieldMap: Record<string, keyof OutMarket> = {
      volume_24h: 'volume_24h',
      liquidity: 'liquidity',
      whale_activity: 'whale_activity',
      top_trader_edge: 'top_trader_edge',
      price_change_24h: 'price_change_24h',
      traders: 'traders',
    };

    const sortField = sortFieldMap[sortBy] || 'volume_24h';
    filtered.sort((a, b) => {
      const aVal = Number(a[sortField]) || 0;
      const bVal = Number(b[sortField]) || 0;
      return bVal - aVal;
    });

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    const paginated = filtered.slice(start, start + pageSize);

    // Build category breakdown
    const categoryBreakdown: Record<string, number> = {};
    for (const m of filtered) {
      categoryBreakdown[m.category] = (categoryBreakdown[m.category] || 0) + 1;
    }

    logger.info({
      total,
      pageSize,
      page,
      category: reqCategory,
      sortBy,
      marketCount: paginated.length,
    }, 'Markets API V2: Fetched markets');

    return NextResponse.json({
      markets: paginated,
      total,
      page,
      pageSize,
      total_pages: Math.max(1, Math.ceil(total / pageSize)),
      categories: categoryBreakdown,
      platforms: { polymarket: allMarkets.length },
      updated_at: new Date().toISOString(),
      source: 'live',
    });
  } catch (error) {
    logger.error({ error }, 'Live markets API V2 error');
    return NextResponse.json(
      {
        error: 'Failed to fetch markets',
        markets: [],
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
