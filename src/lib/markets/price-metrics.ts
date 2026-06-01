/** Extract price change metrics from Polymarket Gamma API payloads (no synthetic randomness). */
export function extractPriceChanges(m: Record<string, unknown>): {
  price_change_5m: number;
  price_change_1h: number;
  price_change_6h: number;
  price_change_24h: number;
} {
  const asPct = (v: unknown): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.abs(n) <= 1 ? +(n * 100).toFixed(2) : +n.toFixed(2);
  };

  return {
    price_change_5m: asPct(m.oneHourPriceChange ?? m.priceChange1h ?? 0),
    price_change_1h: asPct(m.oneHourPriceChange ?? m.priceChange1h ?? 0),
    price_change_6h: asPct(m.oneWeekPriceChange ?? m.priceChange1w ?? 0),
    price_change_24h: asPct(m.oneDayPriceChange ?? m.price_change_24h ?? 0),
  };
}

export function extractAgeHours(m: Record<string, unknown>): number {
  const createdAt = m.createdAt;
  if (typeof createdAt === 'string' || createdAt instanceof Date) {
    return Math.max(0.1, (Date.now() - new Date(createdAt).getTime()) / 3_600_000);
  }
  return 0;
}
