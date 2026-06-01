import { BasePlatform } from './base-platform';
import type { UnifiedMarket, UnifiedTrade } from './types';

const KALSHI_API = process.env.KALSHI_API_URL || 'https://api.elections.kalshi.com/trade-api/v2';

export class KalshiPlatform extends BasePlatform {
  readonly slug = 'kalshi' as const;
  readonly name = 'Kalshi';
  readonly enabled = process.env.KALSHI_ENABLED !== 'false';

  async fetchMarkets(limit = 50): Promise<UnifiedMarket[]> {
    if (!this.enabled) return [];
    try {
      const r = await fetch(`${KALSHI_API}/markets?limit=${limit}&status=open`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
      });
      if (!r.ok) return [];
      const data = await r.json();
      const markets = data.markets || data || [];
      return (markets as Array<Record<string, unknown>>).slice(0, limit).map((m) => {
        const yes = Number(m.yes_ask ?? m.last_price ?? 50);
        return {
          id: String(m.ticker || m.id),
          platform: 'kalshi',
          question: String(m.title || m.subtitle || 'Kalshi market'),
          yesPrice: yes <= 1 ? Math.round(yes * 100) : Math.round(yes),
          noPrice: yes <= 1 ? Math.round((1 - yes) * 100) : Math.round(100 - yes),
          volume24h: Number(m.volume_24h ?? m.volume ?? 0),
          liquidity: Number(m.liquidity ?? 0),
          category: String(m.category || 'economics'),
          url: `https://kalshi.com/markets/${m.ticker || m.id}`,
          externalId: String(m.ticker || m.id),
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
