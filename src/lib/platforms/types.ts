export type PlatformSlug = 'polymarket' | 'kalshi' | 'manifold' | 'predictit';

export interface UnifiedMarket {
  id: string;
  platform: PlatformSlug;
  question: string;
  yesPrice: number;
  noPrice: number;
  volume24h: number;
  liquidity: number;
  category: string;
  url: string;
  imageUrl?: string | null;
  externalId: string;
}

export interface UnifiedTrade {
  id: string;
  platform: PlatformSlug;
  wallet: string;
  marketId: string;
  side: string;
  outcome: string;
  price: number;
  size: number;
  valueUsd: number;
  timestamp: number;
}

export interface PlatformLeaderboardEntry {
  wallet: string;
  displayName: string | null;
  score: number;
  roi: number;
  winRate: number;
  totalTrades: number;
  totalVolumeUsd: number;
}
