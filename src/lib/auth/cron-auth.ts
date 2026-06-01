import type { NextRequest } from 'next/server';

/** Protect destructive/sync admin routes in production. */
export function isCronAuthorized(req: NextRequest): boolean {
  if (process.env.NODE_ENV !== 'production') return true;
  const authHeader = req.headers.get('authorization');
  const apiKey = req.headers.get('x-api-key');
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return authHeader === `Bearer ${secret}` || apiKey === secret;
}
