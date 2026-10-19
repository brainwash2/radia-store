import 'server-only';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Role } from '@/lib/types';

export type CurrentUser = {
  id: string;
  email: string | null;
  role: Role;
};

/**
 * Current authenticated user plus their role, read via the RLS-bound server
 * client (never service role). Returns `null` for anon, or if the profile row
 * is missing (defensive — the trigger should always create one).
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile) return null;

  const role: Role = profile.role === 'admin' ? 'admin' : 'customer';
  return { id: user.id, email: user.email ?? null, role };
}