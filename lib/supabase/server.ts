import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

/**
 * Server-side Supabase client bound to the current request's cookies
 * (RLS-respecting). Use for reads in Server Components / Route Handlers.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Components cannot set cookies; safe to ignore.
          }
        },
      },
    },
  );
}

/**
 * Public, cookie-free client for the storefront catalog (products, categories,
 * variants, images). No `cookies()` call, so it is safe to use inside
 * `unstable_cache` — cached functions cannot touch request-scoped dynamic APIs.
 * RLS still applies (anon role): `products_select` / `categories_select` /
 * `product_variants_select` / `product_images_select` are all
 * `to anon, authenticated using (is_active)` — identical for both roles, so
 * dropping the user's session cookie changes nothing for these reads.
 * NEVER use this for anything that differs per user (cart, orders, profile).
 */
export function createSupabasePublicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/**
 * Privileged client that bypasses RLS. NEVER use in user-facing reads.
 * Only for server actions that have already called `requireAdmin()`.
 */
export function createSupabaseServiceRoleClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
