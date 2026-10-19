import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { updateSupabaseSession } from './lib/supabase/middleware';

const intlMiddleware = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  // 1. Refresh Supabase session cookies. This also mutates `request.cookies`
  //    so the downstream next-intl middleware sees the refreshed session.
  const supabaseResponse = await updateSupabaseSession(request);

  // 2. Run next-intl (locale routing).
  const intlResponse = await intlMiddleware(request);

  // 3. Merge any cookies Supabase set onto the intl response.
  for (const cookie of supabaseResponse.cookies.getAll()) {
    intlResponse.cookies.set(cookie);
  }

  return intlResponse;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};