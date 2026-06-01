import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

interface FeedItem {
  id: string;
  type: 'whale' | 'trade' | 'prediction' | 'alert' | 'signal';
  trader?: string;
  traderWallet?: string;
  action: string;
  market?: string;
  size?: number;
  pmiScore?: number;
  alphaScore?: number;
  change?: number;
  timestamp: number;
  category?: string;
  metadata?: Record<string, any>;
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const limit = Math.min(50, parseInt(url.searchParams.get('limit') || '30'));
    const category = url.searchParams.get('category');

    // Get recent high-activity traders (with real data)
    const traderQuery = category
      ? { totalTrades: { gte: 5 }, categories: { has: category } }
      : { totalTrades: { gte: 5 } };

    const topTraders = await prisma.polymarketTrader.findMany({
      where: traderQuery,
      orderBy: [
        { masterPMI: 'desc' },
        { lastSyncedAt: 'desc' },
      ],
      take: Math.min(limit, 20),
      select: {
        id: true,
        proxyWallet: true,
        displayName: true,
        pseudonym: true,
        totalTrades: true,
        masterPMI: true,
        edgeScore: true,
        alphaScore: true,
        predictiveScore: true,
        roi: true,
        winRate: true,
        totalVolumeUsd: true,
        categories: true,
        lastSyncedAt: true,
        verifiedBadge: true,
      },
    });

    // Get recent predictions with author info
    const recentPredictions = await prisma.prediction.findMany({
      where: { visibility: { in: ['public', 'group'] } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        title: true,
        description: true,
        predictedOutcome: true,
        outcome: true,
        createdAt: true,
        authorId: true,
        category: true,
        expiresAt: true,
        author: {
          select: {
            displayName: true,
            walletAddress: true,
          },
        },
      },
    });

    // Build feed items with real data
    const items: FeedItem[] = [];

    // Add trader activity (real metrics)
    for (const t of topTraders) {
      const volumeUsd = Number(t.totalVolumeUsd) || 0;
      const isWhale = volumeUsd > 100000;
      const isMajorTrader = volumeUsd > 50000;

      items.push({
        id: `trader-${t.id}`,
        type: isWhale ? 'whale' : isMajorTrader ? 'trade' : 'signal',
        trader: t.displayName || t.pseudonym || `${t.proxyWallet.slice(0, 6)}...${t.proxyWallet.slice(-4)}`,
        traderWallet: t.proxyWallet,
        action: `${t.totalTrades} trades in ${t.categories?.[0] || 'general'}${t.verifiedBadge ? ' ✓' : ''}`,
        size: volumeUsd,
        pmiScore: Number(t.masterPMI) || 0,
        alphaScore: Number(t.alphaScore) || Number(t.edgeScore) || 0,
        change: Number(t.roi) || 0,
        timestamp: t.lastSyncedAt?.getTime() || Date.now(),
        category: t.categories?.[0] || 'general',
        metadata: {
          winRate: Number(t.winRate),
          predictiveScore: Number(t.predictiveScore),
          lastSynced: t.lastSyncedAt?.toISOString(),
        },
      });
    }

    // Add predictions with real data
    for (const p of recentPredictions) {
      const isResolved = p.outcome && p.outcome !== 'PENDING';
      const isWinning = p.outcome === 'WIN';

      items.push({
        id: `pred-${p.id}`,
        type: 'prediction',
        trader: p.author?.displayName || 'Anonymous',
        action: `Prediction: ${p.title?.slice(0, 60) || 'Unknown market'}`,
        market: p.title,
        change: isWinning ? 10 : p.outcome === 'LOSS' ? -5 : 0,
        timestamp: p.createdAt?.getTime() || Date.now(),
        category: p.category || 'general',
        metadata: {
          outcome: p.outcome,
          predictedOutcome: p.predictedOutcome,
          expiresAt: p.expiresAt?.toISOString(),
          isResolved,
        },
      });
    }

    // Sort by timestamp desc, then by score
    items.sort((a, b) => {
      if (b.timestamp !== a.timestamp) {
        return b.timestamp - a.timestamp;
      }
      // Secondary sort by PMI score for traders
      return (b.pmiScore || 0) - (a.pmiScore || 0);
    });

    const finalItems = items.slice(0, limit);

    logger.info({
      itemCount: finalItems.length,
      traderCount: topTraders.length,
      predictionCount: recentPredictions.length,
      category,
    }, 'Feed API V2: Generated feed items');

    return NextResponse.json({
      items: finalItems,
      total: items.length,
      timestamp: new Date().toISOString(),
      source: 'live',
    });
  } catch (error) {
    logger.error({ error }, 'Command Center feed V2 error');
    return NextResponse.json(
      {
        items: [],
        error: 'Failed to fetch feed',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
