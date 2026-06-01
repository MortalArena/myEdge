'use client';

import { useEffect, useState } from 'react';

export interface LiveTradeItem {
  id: string;
  wallet: string;
  displayName: string | null;
  whaleTier: string;
  marketTitle: string | null;
  valueUsd: number;
  timestamp: string;
}

export function useLiveStream(enabled = true) {
  const [trades, setTrades] = useState<LiveTradeItem[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const es = new EventSource('/api/live/stream');

    es.addEventListener('connected', () => setConnected(true));
    es.addEventListener('trades', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (Array.isArray(data.items)) setTrades(data.items);
      } catch {
        /* ignore */
      }
    });
    es.onerror = () => setConnected(false);

    return () => {
      es.close();
      setConnected(false);
    };
  }, [enabled]);

  return { trades, connected };
}
