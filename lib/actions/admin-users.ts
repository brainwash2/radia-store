'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/admin';
import { UnauthorizedError } from '@/lib/auth/require-user';
import type { CurrentUser } from '@/lib/auth/session';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

export type UserActionResult = { ok: true } | { ok: false; error: string };

async function authorize(): Promise<{ ok: true; admin: CurrentUser } | { ok: false }> {
  try {
    return { ok: true, admin: await requireAdmin() };
  } catch (err) {
    if (err instanceof UnauthorizedError) return { ok: false };
    throw err;
  }
}

function mapUserError(message: string): string {
  if (message.includes('forbidden')) return 'unauthorized';
  if (message.includes('cannot_change_own_role')) return 'cannot_change_own_role';
  if (message.includes('last_admin')) return 'last_admin';
  if (message.includes('user_not_found')) return 'user_not_found';
  if (message.includes('invalid_role') || message.includes('invalid_input')) return 'invalid_input';
  console.error('[admin/users] rpc failed:', message);
  return 'server_error';
}

const setRoleSchema = z.object({ userId: z.string().uuid(), role: z.enum(['customer', 'admin']) });

export async function setUserRoleAction(input: unknown): Promise<UserActionResult> {
  const auth = await authorize();
  if (!auth.ok) return { ok: false, error: 'unauthorized' };

  const parsed = setRoleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };

  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.rpc('admin_set_user_role', {
    p_actor: auth.admin.id, p_target: parsed.data.userId, p_role: parsed.data.role,
  });
  if (error) return { ok: false, error: mapUserError(error.message) };

  revalidatePath('/admin/users');
  return { ok: true };
}

const resolveRequestSchema = z.object({
  requestId: z.string().uuid(),
  status: z.enum(['done', 'rejected']),
  note: z.string().trim().max(500).optional(),
});

export async function resolveAccountRequestAction(input: unknown): Promise<UserActionResult> {
  const auth = await authorize();
  if (!auth.ok) return { ok: false, error: 'unauthorized' };

  const parsed = resolveRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };

  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.rpc('admin_resolve_account_request', {
    p_actor: auth.admin.id, p_request_id: parsed.data.requestId, p_status: parsed.data.status, p_note: parsed.data.note ?? null,
  });
  if (error) {
    if (error.message.includes('already_resolved')) return { ok: false, error: 'already_resolved' };
    if (error.message.includes('request_not_found')) return { ok: false, error: 'request_not_found' };
    return { ok: false, error: mapUserError(error.message) };
  }

  revalidatePath('/admin/users');
  return { ok: true };
}
