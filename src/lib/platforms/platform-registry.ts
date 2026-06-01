import { KalshiPlatform } from './kalshi-platform';
import { ManifoldPlatform } from './manifold-platform';
import { PolymarketPlatform } from './polymarket-platform';
import { PredictItPlatform } from './predictit-platform';
import type { BasePlatform } from './base-platform';
import type { PlatformSlug, UnifiedMarket } from './types';

const instances: BasePlatform[] = [
  new PolymarketPlatform(),
  new KalshiPlatform(),
  new ManifoldPlatform(),
  new PredictItPlatform(),
];

export function getPlatform(slug: PlatformSlug): BasePlatform | undefined {
  return instances.find((p) => p.slug === slug);
}

export function getEnabledPlatforms(): BasePlatform[] {
  return instances.filter((p) => p.enabled);
}

export async function fetchAllPlatformMarkets(perPlatform = 40): Promise<UnifiedMarket[]> {
  const batches = await Promise.all(
    getEnabledPlatforms().map((p) => p.fetchMarkets(perPlatform).catch(() => []))
  );
  return batches.flat().sort((a, b) => b.volume24h - a.volume24h);
}

export function platformBadge(slug: PlatformSlug): { emoji: string; label: string; color: string } {
  const map: Record<PlatformSlug, { emoji: string; label: string; color: string }> = {
    polymarket: { emoji: '🟣', label: 'Polymarket', color: '#8b5cf6' },
    kalshi: { emoji: '🔵', label: 'Kalshi', color: '#3b82f6' },
    manifold: { emoji: '🟢', label: 'Manifold', color: '#22c55e' },
    predictit: { emoji: '🟡', label: 'PredictIt', color: '#eab308' },
  };
  return map[slug];
}
