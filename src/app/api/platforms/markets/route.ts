import { NextRequest, NextResponse } from 'next/server';
import { cacheGet, cacheSet } from '@/lib/cache';
import { fetchAllPlatformMarkets, getEnabledPlatforms } from '@/lib/platforms/platform-registry';
import type { PlatformSlug } from '@/lib/platforms/types';

export const dynamic = 'force-dynamic';

const CACHE_KEY = 'api:platforms:markets:v1';
const CACHE_TTL = 120;

export async function GET(req: NextRequest) {
  try {
    const platform = req.nextUrl.searchParams.get('platform') as PlatformSlug | null;
    const limit = Math.min(Number(req.nextUrl.searchParams.get('limit')) || 80, 200);
    const cacheKey = platform ? `${CACHE_KEY}:${platform}:${limit}` : `${CACHE_KEY}:all:${limit}`;

    const cached = await cacheGet<{ markets: unknown[]; platforms: string[] }>(cacheKey);
    if (cached) {
      return NextResponse.json({ ...cached, cached: true });
    }

    let markets;
    if (platform) {
      const p = getEnabledPlatforms().find((x) => x.slug === platform);
      markets = p ? await p.fetchMarkets(limit) : [];
    } else {
      markets = await fetchAllPlatformMarkets(Math.ceil(limit / 4));
    }

    const payload = {
      markets: markets.slice(0, limit),
      platforms: getEnabledPlatforms().map((p) => p.slug),
      total: markets.length,
    };

    await cacheSet(cacheKey, payload, CACHE_TTL);
    return NextResponse.json({ ...payload, cached: false });
  } catch (error) {
    console.error('Platforms markets API error:', error);
    return NextResponse.json({ markets: [], error: 'Failed to fetch markets' }, { status: 500 });
  }
}
