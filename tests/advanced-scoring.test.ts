import { describe, it, expect } from 'vitest';
import { calculateAdvancedScores } from '@/lib/analytics/advanced-scoring';

describe('Advanced Scoring V3', () => {
  it('returns safe defaults for a brand-new wallet with one trade', () => {
    const scores = calculateAdvancedScores(
      { totalVolumeUsd: 100 },
      [{ outcome: 'YES', pnl: 5, valueUsd: 100, price: 50 }]
    );
    expect(scores.smartScore).toBe(0);
    expect(scores.whaleTier).toBe('PLANKTON');
    expect(Number.isFinite(scores.sortinoRatio)).toBe(true);
    expect(Number.isFinite(scores.sharpeRatio)).toBe(true);
  });

  it('handles 100% win rate without NaN or Infinity', () => {
    const trades = Array.from({ length: 30 }, () => ({
      outcome: 'YES',
      pnl: 20,
      valueUsd: 200,
      price: 70,
    }));
    const scores = calculateAdvancedScores({ totalVolumeUsd: 50000 }, trades);
    expect(Number.isFinite(scores.smartScore)).toBe(true);
    expect(Number.isFinite(scores.kellyCriterion)).toBe(true);
    expect(scores.returnRating).toBe('S');
  });

  it('handles 100% loss rate without NaN or Infinity', () => {
    const trades = Array.from({ length: 30 }, () => ({
      outcome: 'NO',
      pnl: -20,
      valueUsd: 200,
      price: 70,
    }));
    const scores = calculateAdvancedScores({ totalVolumeUsd: 50000 }, trades);
    expect(Number.isFinite(scores.smartScore)).toBe(true);
    expect(Number.isFinite(scores.maxDrawdown)).toBe(true);
    expect(scores.returnRating).toBe('D');
  });
});
