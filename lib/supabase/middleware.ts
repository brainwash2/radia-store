import { createServerClient } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import { NextResponse as R } from 'next/server';
export async function updateSupabaseSession(request: NextRequest) {
  let response = R.next();
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll() { return request.cookies.getAll(); }, setAll(cookiesToSet) { for (const { name, value } of cookiesToSet) { request.cookies.set(name, value); } response = R.next({ request }); for (const { name, value, options } of cookiesToSet) { response.cookies.set(name, value, options); } } },
  });
  await supabase.auth.getUser();
  return response as NextResponse;
}
