import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Server-Sent Events: latest trades from DB (real data only). */
export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      send('connected', { ts: Date.now() });

      const tick = async () => {
        try {
          const trades = await prisma.polymarketTrade.findMany({
            orderBy: { timestamp: 'desc' },
            take: 15,
            select: {
              id: true,
              marketId: true,
              marketTitle: true,
              side: true,
              outcome: true,
              valueUsd: true,
              timestamp: true,
              trader: { select: { proxyWallet: true, displayName: true, whaleTier: true } },
            },
          });

          send('trades', {
            items: trades.map((t) => ({
              id: t.id,
              wallet: t.trader.proxyWallet,
              displayName: t.trader.displayName,
              whaleTier: t.trader.whaleTier,
              marketId: t.marketId,
              marketTitle: t.marketTitle,
              side: t.side,
              outcome: t.outcome,
              valueUsd: Number(t.valueUsd),
              timestamp: t.timestamp.toISOString(),
            })),
          });
        } catch {
          send('error', { message: 'tick failed' });
        }
      };

      await tick();
      const interval = setInterval(tick, 15_000);

      const keepAlive = setInterval(() => {
        controller.enqueue(encoder.encode(': ping\n\n'));
      }, 25_000);

      return () => {
        clearInterval(interval);
        clearInterval(keepAlive);
      };
    },
    cancel() {
      /* client disconnected */
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
