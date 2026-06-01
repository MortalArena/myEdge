import { getLeaderboard } from '@/lib/polymarket/leaderboard';
import { fetchAllActiveMarkets } from '@/lib/polymarket/full-fetcher';
import { getTradesForUser } from '@/lib/polymarket/data';
import { BasePlatform } from './base-platform';
import type { PlatformLeaderboardEntry, UnifiedMarket, UnifiedTrade } from './types';

export class PolymarketPlatform extends BasePlatform {
  readonly slug = 'polymarket' as const;
  readonly name = 'Polymarket';
  readonly enabled = true;

  async fetchMarkets(limit = 100): Promise<UnifiedMarket[]> {
    const markets = await fetchAllActiveMarkets('all', 3);
    return markets.slice(0, limit).map((m) => ({
      id: m.id,
      platform: 'polymarket',
      question: m.question,
      yesPrice: m.yes_price,
      noPrice: m.no_price,
      volume24h: m.volume_24h,
      liquidity: m.liquidity,
      category: m.category || 'general',
      url: m.url,
      imageUrl: m.image_url,
      externalId: m.conditionId || m.id,
    }));
  }

  async fetchTrades(wallet: string, limit = 100): Promise<UnifiedTrade[]> {
    const rows = await getTradesForUser(wallet.toLowerCase(), limit, 0);
    return rows.map((t, i) => ({
      id: t.transactionHash || `${wallet}-${t.timestamp}-${i}`,
      platform: 'polymarket',
      wallet: wallet.toLowerCase(),
      marketId: t.conditionId || t.asset || 'unknown',
      side: t.side || 'BUY',
      outcome: t.outcome || 'YES',
      price: Number(t.price) || 0,
      size: Number(t.size) || 0,
      valueUsd: Number(t.usdcSize) || Number(t.size) * Number(t.price) || 0,
      timestamp: Number(t.timestamp) * 1000,
    }));
  }

  async fetchLeaderboard(limit = 50): Promise<PlatformLeaderboardEntry[]> {
    const board = await getLeaderboard({ limit, sortBy: 'masterPMI' as never });
    return board.entries.map((e) => ({
      wallet: e.trader.proxyWallet,
      displayName: e.trader.displayName,
      score: Number((e as { v2?: { masterPMI?: number } }).v2?.masterPMI ?? e.trader.trustScore),
      roi: e.trader.roi,
      winRate: e.trader.winRate,
      totalTrades: e.trader.totalTrades,
      totalVolumeUsd: e.trader.totalVolumeUsd,
    }));
  }
}
