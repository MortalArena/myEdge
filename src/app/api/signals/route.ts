import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { cacheGet, cacheSet } from '@/lib/cache';

export const dynamic = 'force-dynamic';

const CACHE_KEY = 'api:signals:v1';
const CACHE_TTL_SECONDS = 45;

export async function GET(req: NextRequest) {
  try {
    const cached = await cacheGet<{ signals: unknown[]; total: number }>(CACHE_KEY);
    if (cached) {
      return NextResponse.json({ signals: cached.signals, total: cached.total, cached: true });
    }

    const traders = await prisma.polymarketTrader.findMany({
      where: { totalTrades: { gt: 0 } },
      orderBy: { masterPMI: 'desc' },
      take: 100,
      select: {
        proxyWallet: true,
        displayName: true,
        totalVolumeUsd: true,
        masterPMI: true,
        alphaScore: true,
        smartScore: true,
        insiderScore: true,
        stealthScore: true,
        whaleTier: true,
        totalTrades: true,
        winRate: true,
        roi: true,
        categories: true,
      },
    });

    const signals: Array<Record<string, unknown>> = [];

    for (const trader of traders) {
      const volume = Number(trader.totalVolumeUsd) || 0;
      const pmi = Number(trader.masterPMI) || 0;
      const alpha = Number(trader.alphaScore) || 0;
      const insider = Number(trader.insiderScore) || 0;
      const stealth = Number(trader.stealthScore) || 0;
      const smart = Number(trader.smartScore) || 0;

      if (volume > 100000) {
        signals.push({
          id: `whale-${trader.proxyWallet.slice(0, 8)}`,
          type: 'WHALE_ACTIVITY',
          severity: volume > 1000000 ? 'CRITICAL' : volume > 500000 ? 'HIGH' : 'MEDIUM',
          icon: '🐋',
          title: `Whale: ${trader.displayName || `${trader.proxyWallet.slice(0, 10)}...`}`,
          description: `Volume: $${volume.toLocaleString()} · PMI: ${pmi.toFixed(1)}`,
          trader: trader.proxyWallet,
          data: { volume, pmi, alpha },
          timestamp: Date.now(),
        });
      }

      if (pmi > 80 && Number(trader.totalTrades) > 20) {
        signals.push({
          id: `smart-${trader.proxyWallet.slice(0, 8)}`,
          type: 'SMART_MONEY',
          severity: pmi > 90 ? 'CRITICAL' : 'HIGH',
          icon: '🧠',
          title: `Smart Money: ${trader.displayName || `${trader.proxyWallet.slice(0, 10)}...`}`,
          description: `PMI: ${pmi.toFixed(1)} · Alpha: ${alpha.toFixed(1)} · Smart: ${smart.toFixed(1)}`,
          trader: trader.proxyWallet,
          data: { pmi, alpha, smart },
          timestamp: Date.now(),
        });
      }

      if (insider > 60) {
        signals.push({
          id: `insider-${trader.proxyWallet.slice(0, 8)}`,
          type: 'INSIDER',
          severity: insider > 80 ? 'CRITICAL' : 'HIGH',
          icon: '🕵️',
          title: `Insider: ${trader.displayName || `${trader.proxyWallet.slice(0, 10)}...`}`,
          description: `Insider Score: ${insider.toFixed(0)} · Win Rate: ${Number(trader.winRate || 0).toFixed(0)}%`,
          trader: trader.proxyWallet,
          data: { insider, winRate: trader.winRate },
          timestamp: Date.now(),
        });
      }

      if (stealth > 70) {
        signals.push({
          id: `stealth-${trader.proxyWallet.slice(0, 8)}`,
          type: 'STEALTH',
          severity: stealth > 85 ? 'CRITICAL' : 'HIGH',
          icon: '👻',
          title: `Stealth Trader: ${trader.displayName || `${trader.proxyWallet.slice(0, 10)}...`}`,
          description: `Stealth Score: ${stealth.toFixed(0)} · Volume: $${volume.toLocaleString()}`,
          trader: trader.proxyWallet,
          data: { stealth, volume },
          timestamp: Date.now(),
        });
      }
    }

    const sevOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    signals.sort(
      (a, b) =>
        (sevOrder[a.severity as keyof typeof sevOrder] ?? 3) -
        (sevOrder[b.severity as keyof typeof sevOrder] ?? 3)
    );

    const payload = { signals, total: signals.length };
    await cacheSet(CACHE_KEY, payload, CACHE_TTL_SECONDS);

    return NextResponse.json({ ...payload, cached: false });
  } catch (error) {
    console.error('Signals API error:', error);
    return NextResponse.json({ signals: [], error: 'Failed to generate signals' }, { status: 500 });
  }
}
