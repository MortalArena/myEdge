import { NextResponse } from 'next/server';
import { cacheGet, cacheSet } from '@/lib/cache';
import { scanArbitrageOpportunities } from '@/lib/arbitrage/neg-risk-scanner';
import { fetchAllPlatformMarkets } from '@/lib/platforms/platform-registry';

export const dynamic = 'force-dynamic';

const CACHE_KEY = 'api:arbitrage:opportunities:v1';
const CACHE_TTL = 300;

export async function GET() {
  try {
    const cached = await cacheGet<{ opportunities: unknown[] }>(CACHE_KEY);
    if (cached) {
      return NextResponse.json({ ...cached, cached: true });
    }

    const markets = await fetchAllPlatformMarkets(60);
    const opportunities = scanArbitrageOpportunities(markets);
    const payload = { opportunities, total: opportunities.length };
    await cacheSet(CACHE_KEY, payload, CACHE_TTL);

    return NextResponse.json({ ...payload, cached: false });
  } catch (error) {
    console.error('Arbitrage API error:', error);
    return NextResponse.json({ opportunities: [], error: 'Scan failed' }, { status: 500 });
  }
}
