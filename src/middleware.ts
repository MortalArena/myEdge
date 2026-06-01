import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const LOCALE_COOKIE = 'nt-locale';

const PROTECTED_WRITE_PREFIXES = [
  '/api/populate',
  '/api/leaderboard/populate',
  '/api/leaderboard/seed',
  '/api/discover-all',
  '/api/admin',
];

export function middleware(request: NextRequest) {
  const res = NextResponse.next();

  const locale = request.cookies.get(LOCALE_COOKIE)?.value;
  if (locale !== 'en') {
    res.cookies.set(LOCALE_COOKIE, 'en', { path: '/', maxAge: 60 * 60 * 24 * 365 });
  }

  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https: wss:; frame-ancestors 'none';"
  );

  if (process.env.NODE_ENV === 'production') {
    const path = request.nextUrl.pathname;
    const isProtected = PROTECTED_WRITE_PREFIXES.some((p) => path.startsWith(p));
    if (isProtected && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
      const secret = process.env.CRON_SECRET;
      const auth = request.headers.get('authorization');
      const apiKey = request.headers.get('x-api-key');
      const querySecret = request.nextUrl.searchParams.get('secret');
      const ok =
        secret &&
        (auth === `Bearer ${secret}` || apiKey === secret || querySecret === secret);
      if (!ok) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }
  }

  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
