import type { PolymarketTrade, PolymarketPosition } from '@/lib/polymarket/types';
import type { TradeRecord } from '@/lib/analytics/types';

/**
 * Build REAL trade records from Polymarket Data API.
 * 
 * This is the corrected version that uses ACTUAL trade data instead of fabricated PnL.
 * 
 * PnL calculation strategy:
 * - BUY: cost basis = size * price (money spent opening position)
 * - SELL: proceeds = size * price (money received closing position)
 * - For matched round-trips (BUY then SELL on same asset): realized PnL = proceeds - cost
 * - For closed positions: use realizedPnl directly from API (REAL data)
 * - For open positions: unrealized PnL = size * (curPrice - avgPrice)
 * - NEVER fabricate PnL or assume 2% gains for unmatched trades
 */
export function tradesFromPolymarketFixed(
  trades: PolymarketTrade[],
  closedPositions?: PolymarketPosition[]
): {
  tradeRecords: TradeRecord[];
  totalVolumeUsd: number;
  avgTradeSize: number;
  timingScore: number;
  realizedTrades: number;
  unrealizedTrades: number;
} {
  const tradeRecords: TradeRecord[] = [];
  let totalVolumeUsd = 0;
  let realizedTrades = 0;
  let unrealizedTrades = 0;

  // ── Build position maps for round-trip matching ──
  // Track cumulative buys/sells per asset to compute weighted PnL
  const assetPositions: Map<string, {
    totalCost: number;
    totalSize: number;
    entryTime: number;
    trades: PolymarketTrade[];
  }> = new Map();

  // Sort trades by timestamp to ensure chronological order
  const sortedTrades = [...trades].sort((a, b) => {
    const aTs = a.timestamp > 1e12 ? a.timestamp / 1000 : a.timestamp;
    const bTs = b.timestamp > 1e12 ? b.timestamp / 1000 : b.timestamp;
    return aTs - bTs;
  });

  for (const t of sortedTrades) {
    const ts = t.timestamp > 1e12 ? Math.floor(t.timestamp / 1000) : t.timestamp;
    const notional = t.size * t.price;
    totalVolumeUsd += notional;

    const asset = t.asset ?? t.conditionId ?? `market-${t.marketId}`;

    if (t.side === 'BUY') {
      const existing = assetPositions.get(asset) ?? {
        totalCost: 0,
        totalSize: 0,
        entryTime: ts,
        trades: [],
      };
      existing.totalCost += notional;
      existing.totalSize += t.size;
      existing.trades.push(t);
      assetPositions.set(asset, existing);

      // BUY record: cost basis (money spent opening position)
      // NO fabricated slippage - use actual price
      tradeRecords.push({
        pnl: 0, // PnL not realized until SELL
        entryPrice: t.price,
        exitPrice: t.price,
        size: t.size,
        entryTime: ts,
        exitTime: ts,
      });

      unrealizedTrades++;
    } else {
      // SELL: compute REAL realized PnL using average cost basis
      const posInfo = assetPositions.get(asset);
      let pnl = 0;
      let entryPrice = t.price;
      let entryTime = ts - 3600; // fallback: 1h before

      if (posInfo && posInfo.totalSize > 0) {
        // REAL calculation: proceeds - cost basis
        const avgCost = posInfo.totalCost / posInfo.totalSize;
        const sellProceeds = t.size * t.price;
        const costBasis = t.size * avgCost;
        pnl = sellProceeds - costBasis;
        entryPrice = avgCost;
        entryTime = posInfo.entryTime;

        // Reduce tracked position
        const matchedSize = Math.min(t.size, posInfo.totalSize);
        posInfo.totalSize -= matchedSize;
        posInfo.totalCost -= matchedSize * avgCost;
        if (posInfo.totalSize <= 0) {
          assetPositions.delete(asset);
        }

        realizedTrades++;
      } else {
        // No prior buy found - this is a SHORT SELL or orphaned SELL
        // DO NOT fabricate PnL - mark as unmatched and use 0 PnL
        pnl = 0; // REAL: unknown PnL without entry
        unrealizedTrades++;
      }

      tradeRecords.push({
        pnl,
        entryPrice,
        exitPrice: t.price,
        size: t.size,
        entryTime,
        exitTime: ts,
      });
    }
  }

  // ── Add closed position data (REAL realized PnL from API) ──
  if (closedPositions?.length) {
    for (const p of closedPositions) {
      const realized = Number(p.realizedPnl ?? p.cashPnl ?? 0);
      
      // Only include if there's actual PnL data
      if (realized !== 0 && p.avgPrice && p.curPrice) {
        const entryPrice = Number(p.avgPrice);
        const exitPrice = Number(p.curPrice);
        const size = Number(p.size ?? 1);
        
        // Use actual timestamps if available, otherwise estimate
        const entryTime = p.openedAt 
          ? Math.floor(new Date(p.openedAt).getTime() / 1000)
          : Math.floor(Date.now() / 1000) - 86400 * 3;
        const exitTime = p.closedAt
          ? Math.floor(new Date(p.closedAt).getTime() / 1000)
          : Math.floor(Date.now() / 1000);

        tradeRecords.push({
          pnl: realized,
          entryPrice,
          exitPrice,
          size,
          entryTime,
          exitTime,
        });

        totalVolumeUsd += Math.abs(size * entryPrice);
        realizedTrades++;
      }
    }
  }

  const avgTradeSize = sortedTrades.length ? totalVolumeUsd / sortedTrades.length : 0;

  // ── Timing score: measures how well-spread trades are across hours/days ──
  // Active traders who trade at different hours = better timing skill
  const hours = new Set<number>();
  const days = new Set<string>();
  for (const t of sortedTrades) {
    const d = new Date(
      (t.timestamp > 1e12 ? t.timestamp : t.timestamp * 1000)
    );
    hours.add(d.getUTCHours());
    days.add(d.toDateString());
  }

  // Unique hours covered (0-23 range) — more spread = higher timing score
  const hourCoverage = hours.size / 24;
  // Multi-day activity bonus
  const dayBonus = Math.min(1, days.size / 7);
  const timingScore = Math.min(100, (hourCoverage * 60 + dayBonus * 40));

  return {
    tradeRecords,
    totalVolumeUsd,
    avgTradeSize,
    timingScore,
    realizedTrades,
    unrealizedTrades,
  };
}

/**
 * Keep the old function for backward compatibility but mark it as deprecated
 * @deprecated Use tradesFromPolymarketFixed instead for accurate scoring
 */
export { tradesFromPolymarket } from './trade-metrics';
