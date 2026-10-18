'use client';
import { createBrowserClient } from '@supabase/ssr';
type BrowserClient = ReturnType<typeof createBrowserClient>;
let cached: BrowserClient | undefined;
export function getSupabaseBrowserClient(): BrowserClient {
  if (!cached) {
    cached = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  }
  return cached;
}
