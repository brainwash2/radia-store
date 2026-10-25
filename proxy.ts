import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { updateSupabaseSession } from './lib/supabase/middleware';
import { buildSecurityHeaders } from './lib/security/headers';

const intlMiddleware = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const { csp, headers: securityHeaders } = buildSecurityHeaders(nonce);

  request.headers.set('x-nonce', nonce);
  request.headers.set('Content-Security-Policy', csp);

  const supabaseResponse = await updateSupabaseSession(request);
  const intlResponse = await intlMiddleware(request);

  for (const cookie of supabaseResponse.cookies.getAll()) {
    intlResponse.cookies.set(cookie);
  }

  intlResponse.headers.set('Content-Security-Policy', csp);
  intlResponse.headers.set('x-nonce', nonce);
  for (const [key, value] of Object.entries(securityHeaders)) {
    intlResponse.headers.set(key, value);
  }

  return intlResponse;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
