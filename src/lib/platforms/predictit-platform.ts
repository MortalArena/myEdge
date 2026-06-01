import { BasePlatform } from './base-platform';
import type { UnifiedMarket, UnifiedTrade } from './types';

/** PredictIt public market list (read-only). */
export class PredictItPlatform extends BasePlatform {
  readonly slug = 'predictit' as const;
  readonly name = 'PredictIt';
  readonly enabled = process.env.PREDICTIT_ENABLED !== 'false';

  async fetchMarkets(limit = 50): Promise<UnifiedMarket[]> {
    if (!this.enabled) return [];
    try {
      const r = await fetch('https://www.predictit.org/api/marketdata/all/', {
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
        headers: { Accept: 'application/json' },
      });
      if (!r.ok) return [];
      const data = await r.json();
      const markets = (data.markets || []) as Array<Record<string, unknown>>;
      const out: UnifiedMarket[] = [];
      for (const m of markets) {
        const contracts = (m.contracts || []) as Array<Record<string, unknown>>;
        for (const c of contracts) {
          if (out.length >= limit) break;
          const last = Number(c.lastTradePrice ?? 0.5);
          out.push({
            id: String(c.id),
            platform: 'predictit',
            question: `${m.name} — ${c.name}`,
            yesPrice: Math.round(last * 100),
            noPrice: Math.round((1 - last) * 100),
            volume24h: 0,
            liquidity: 0,
            category: 'politics',
            url: String(c.url || 'https://www.predictit.org'),
            externalId: String(c.id),
          });
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  async fetchTrades(_wallet: string, _limit?: number): Promise<UnifiedTrade[]> {
    return [];
  }
}
