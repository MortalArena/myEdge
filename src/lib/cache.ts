import { getRedisConnection } from '@/lib/queue/redis';

const memoryCache = new Map<string, { value: string; expiresAt: number }>();

function safeJsonParse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedisConnection();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw) return safeJsonParse<T>(raw);
    } catch {
      /* fall through to memory */
    }
  }

  const entry = memoryCache.get(key);
  if (!entry || entry.expiresAt < Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return safeJsonParse<T>(entry.value);
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const payload = JSON.stringify(value);
  const redis = getRedisConnection();
  if (redis) {
    try {
      await redis.setex(key, ttlSeconds, payload);
      return;
    } catch {
      /* fall through to memory */
    }
  }

  memoryCache.set(key, {
    value: payload,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export function sanitizeMetric(value: number, fallback = 0): number {
  if (!Number.isFinite(value) || Number.isNaN(value)) return fallback;
  return value;
}
