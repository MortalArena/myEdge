import type { PlatformLeaderboardEntry, PlatformSlug, UnifiedMarket, UnifiedTrade } from './types';

export abstract class BasePlatform {
  abstract readonly slug: PlatformSlug;
  abstract readonly name: string;
  abstract readonly enabled: boolean;

  abstract fetchMarkets(limit?: number): Promise<UnifiedMarket[]>;
  abstract fetchTrades(wallet: string, limit?: number): Promise<UnifiedTrade[]>;

  async fetchLeaderboard(_limit?: number): Promise<PlatformLeaderboardEntry[]> {
    return [];
  }
}
