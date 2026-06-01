import { BasePlatform } from './base-platform';
import type { UnifiedMarket, UnifiedTrade } from './types';

const MANIFOLD_API = 'https://manifold.markets/api/v0';

export class ManifoldPlatform extends BasePlatform {
  readonly slug = 'manifold' as const;
  readonly name = 'Manifold';
  readonly enabled = process.env.MANIFOLD_ENABLED !== 'false';

  async fetchMarkets(limit = 50): Promise<UnifiedMarket[]> {
    if (!this.enabled) return [];
    try {
      const r = await fetch(`${MANIFOLD_API}/search-markets?term=&limit=${limit}&filter=open`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
      });
      if (!r.ok) return [];
      const markets = (await r.json()) as Array<Record<string, unknown>>;
      return markets.slice(0, limit).map((m) => {
        const p = Number(m.probability ?? 0.5);
        const yes = Math.round(p * 100);
        return {
          id: String(m.id),
          platform: 'manifold',
          question: String(m.question || 'Manifold market'),
          yesPrice: yes,
          noPrice: 100 - yes,
          volume24h: Number(m.volume24Hours ?? m.totalLiquidity ?? 0),
          liquidity: Number(m.totalLiquidity ?? 0),
          category: 'general',
          url: String(m.url || `https://manifold.markets/${m.creatorUsername}/${m.slug}`),
          externalId: String(m.id),
        };
      });
    } catch {
      return [];
    }
  }

  async fetchTrades(_wallet: string, _limit?: number): Promise<UnifiedTrade[]> {
    return [];
  }
}
