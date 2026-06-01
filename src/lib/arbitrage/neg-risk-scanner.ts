import type { UnifiedMarket } from '@/lib/platforms/types';

export interface ArbitrageOpportunity {
  question: string;
  platforms: Array<{ platform: string; yesPrice: number; url: string }>;
  totalYesPrice: number;
  arbitrageProfitPct: number;
  strategy: string;
}

function normalizeQuestion(q: string): string {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function similarity(a: string, b: string): number {
  const wa = new Set(a.split(' ').filter((w) => w.length > 3));
  const wb = new Set(b.split(' ').filter((w) => w.length > 3));
  if (!wa.size || !wb.size) return 0;
  let inter = 0;
  for (const w of wa) if (wb.has(w)) inter++;
  return inter / Math.max(wa.size, wb.size);
}

/** Group similar markets and detect negative-risk style spreads (sum of YES > 100%). */
export function scanArbitrageOpportunities(markets: UnifiedMarket[]): ArbitrageOpportunity[] {
  const groups: UnifiedMarket[][] = [];
  const used = new Set<string>();

  for (const m of markets) {
    const key = `${m.platform}:${m.id}`;
    if (used.has(key)) continue;
    const norm = normalizeQuestion(m.question);
    const group = [m];
    used.add(key);

    for (const other of markets) {
      const okey = `${other.platform}:${other.id}`;
      if (used.has(okey) || other.platform === m.platform) continue;
      if (similarity(norm, normalizeQuestion(other.question)) >= 0.45) {
        group.push(other);
        used.add(okey);
      }
    }

    if (group.length > 1) groups.push(group);
  }

  const opportunities: ArbitrageOpportunity[] = [];

  for (const group of groups) {
    const totalYes = group.reduce((s, m) => s + m.yesPrice / 100, 0);
    if (totalYes <= 1.02) continue;
    const profit = (totalYes - 1) * 100;
    opportunities.push({
      question: group[0].question,
      platforms: group.map((m) => ({
        platform: m.platform,
        yesPrice: m.yesPrice,
        url: m.url,
      })),
      totalYesPrice: +(totalYes * 100).toFixed(1),
      arbitrageProfitPct: +profit.toFixed(1),
      strategy: 'Cross-platform YES bundle — verify resolution rules before trading',
    });
  }

  return opportunities.sort((a, b) => b.arbitrageProfitPct - a.arbitrageProfitPct).slice(0, 30);
}
