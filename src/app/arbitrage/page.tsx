'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { platformBadge } from '@/lib/platforms/platform-registry';
import type { PlatformSlug } from '@/lib/platforms/types';

interface Opportunity {
  question: string;
  platforms: Array<{ platform: string; yesPrice: number; url: string }>;
  totalYesPrice: number;
  arbitrageProfitPct: number;
  strategy: string;
}

export default function ArbitragePage() {
  const [ops, setOps] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/arbitrage/opportunities')
      .then((r) => r.json())
      .then((d) => setOps(d.opportunities || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#030712] text-white p-6">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-xs text-zinc-500 hover:text-white">← Trading Desk</Link>
        <h1 className="mt-4 text-2xl font-bold">Cross-Platform Arbitrage</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Live scan across Polymarket, Kalshi, Manifold, and PredictIt. Verify resolution rules before trading.
        </p>

        {loading && <p className="mt-8 text-zinc-500">Scanning markets…</p>}

        {!loading && ops.length === 0 && (
          <p className="mt-8 rounded-lg border border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
            No arbitrage clusters detected right now. Data refreshes every 5 minutes.
          </p>
        )}

        <div className="mt-6 space-y-4">
          {ops.map((op, i) => (
            <div key={i} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h2 className="text-sm font-semibold flex-1">{op.question}</h2>
                <span className="rounded bg-emerald-500/20 px-2 py-1 text-xs font-bold text-emerald-400">
                  +{op.arbitrageProfitPct}% edge
                </span>
              </div>
              <p className="mt-2 text-xs text-zinc-500">{op.strategy}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {op.platforms.map((p) => {
                  const badge = platformBadge(p.platform as PlatformSlug);
                  return (
                    <a
                      key={p.platform}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-zinc-700 px-3 py-2 text-xs hover:border-zinc-500"
                    >
                      {badge.emoji} {badge.label} · YES {p.yesPrice}¢
                    </a>
                  );
                })}
              </div>
              <p className="mt-3 font-mono text-[10px] text-zinc-500">
                Combined YES: {op.totalYesPrice}%
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
