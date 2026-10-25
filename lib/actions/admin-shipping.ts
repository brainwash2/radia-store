'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth/admin';
import { UnauthorizedError } from '@/lib/auth/require-user';
import type { CurrentUser } from '@/lib/auth/session';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

export type ShippingActionResult = { ok: true } | { ok: false; error: string };

async function authorize(): Promise<{ ok: true; admin: CurrentUser } | { ok: false }> {
  try {
    return { ok: true, admin: await requireAdmin() };
  } catch (err) {
    if (err instanceof UnauthorizedError) return { ok: false };
    throw err;
  }
}

function mapShippingError(message: string): string {
  if (message.includes('forbidden')) return 'unauthorized';
  if (message.includes('unknown_wilaya')) return 'unknown_wilaya';
  if (message.includes('invalid_fee') || message.includes('invalid_row') || message.includes('invalid_input')) return 'invalid_input';
  if (message.includes('too_many_rows') || message.includes('empty_input')) return 'invalid_input';
  console.error('[admin/shipping] rpc failed:', message);
  return 'server_error';
}

const rateRowSchema = z.object({
  wilayaCode: z.number().int().min(1).max(99),
  homeFee: z.number().int().positive().max(50_000),
  deskFee: z.number().int().positive().max(50_000),
});
const bulkInputSchema = z.object({ rows: z.array(rateRowSchema).min(1).max(69) });

export async function bulkUpdateShippingRatesAction(input: unknown): Promise<ShippingActionResult> {
  const auth = await authorize();
  if (!auth.ok) return { ok: false, error: 'unauthorized' };

  const parsed = bulkInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };

  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.rpc('admin_bulk_upsert_shipping_rates', {
    p_actor: auth.admin.id,
    p_rows: parsed.data.rows.map((r) => ({ wilaya_code: r.wilayaCode, home_fee: r.homeFee, desk_fee: r.deskFee })),
  });
  if (error) return { ok: false, error: mapShippingError(error.message) };

  revalidatePath('/', 'layout');
  revalidatePath('/admin/shipping');
  return { ok: true };
}

const toggleSchema = z.object({ wilayaCode: z.number().int().min(1).max(99), isActive: z.boolean() });

export async function setWilayaActiveAction(input: unknown): Promise<ShippingActionResult> {
  const auth = await authorize();
  if (!auth.ok) return { ok: false, error: 'unauthorized' };

  const parsed = toggleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };

  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.rpc('admin_set_wilaya_active', {
    p_actor: auth.admin.id,
    p_wilaya_code: parsed.data.wilayaCode,
    p_is_active: parsed.data.isActive,
  });
  if (error) return { ok: false, error: mapShippingError(error.message) };

  revalidatePath('/', 'layout');
  revalidatePath('/admin/shipping');
  return { ok: true };
}
