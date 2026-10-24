'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { checkAndConsumeRateLimit } from '@/lib/auth/rate-limit';

const EMAIL = z.string().trim().toLowerCase().email();
const PASSWORD = z.string().min(8).max(72);

const loginSchema = z.object({ email: EMAIL, password: z.string().min(1) });
const registerSchema = z.object({ email: EMAIL, password: PASSWORD, fullName: z.string().trim().min(1).max(120) });

export type AuthErrorCode = 
  | 'invalid_credentials'
  | 'rate_limited'
  | 'email_taken'
  | 'signup_failed'
  | 'password_too_short'
  | 'invalid_input';

export type AuthState = { ok: true; redirectTo?: string } | { ok: false; errorCode: AuthErrorCode | null };

function ipFromHeaders(h: Headers): string {
  const fwd = h.get('x-forwarded-for');
  return fwd ? fwd.split(',')[0]!.trim() : (h.get('x-real-ip') ?? 'unknown');
}

function safeNext(raw: FormDataEntryValue | null): string {
  if (typeof raw !== 'string') return '/';
  const v = raw.trim();
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\')) return '/';
  return v;
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') });
  if (!parsed.success) return { ok: false, errorCode: 'invalid_credentials' };

  const ip = ipFromHeaders(await headers());
  const limit = await checkAndConsumeRateLimit('login', `${ip}:${parsed.data.email}`);
  if (!limit.ok) return { ok: false, errorCode: 'rate_limited' };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, errorCode: 'invalid_credentials' };

  revalidatePath('/', 'layout');
  return { ok: true, redirectTo: safeNext(formData.get('next')) };
}

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    email: formData.get('email'), password: formData.get('password'), fullName: formData.get('fullName'),
  });
  if (!parsed.success) return { ok: false, errorCode: 'invalid_input' };

  const ip = ipFromHeaders(await headers());
  const limit = await checkAndConsumeRateLimit('register', ip);
  if (!limit.ok) return { ok: false, errorCode: 'rate_limited' };

  const next = safeNext(formData.get('next'));
  const locale = await getLocale();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://radia-store.vercel.app';
  
  // Construct the secure callback URL
  const redirectTo = `${siteUrl}/${locale}/auth/callback?next=${encodeURIComponent(next)}`;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email, 
    password: parsed.data.password,
    options: { 
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: redirectTo,
    },
  });

  if (error) {
    // LOG THE REAL ERROR FOR VERCEL LOGS
    console.error("[auth/register] Supabase error:", error.message);
    
    const taken = error.message.toLowerCase().includes('already');
    return { ok: false, errorCode: taken ? 'email_taken' : 'signup_failed' };
  }
  
  if (data.session) {
    revalidatePath('/', 'layout');
    return { ok: true, redirectTo: next };
  }
  
  return { ok: true, redirectTo: `/login?confirm=1&next=${encodeURIComponent(next)}` };
}

export async function logoutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  const locale = await getLocale();
  redirect(`/${locale}`);
}
