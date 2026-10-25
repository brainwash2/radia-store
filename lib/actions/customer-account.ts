'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/require-user';
import { createSupabaseServerClient, createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { checkAndConsumeRateLimit } from '@/lib/auth/rate-limit';
import { generateOtpCode, hashOtpCode, OTP_TTL_SECONDS } from '@/lib/auth/otp';
import { sendOtpSms } from '@/lib/otp/sender';

export type AccountActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

function failure(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function normalizePhone(raw: string): string {
  return raw.trim().replace(/[\s-]/g, '').replace(/^\+213/, '0');
}

const PHONE_RE = /^0[5-7][0-9]{8}$/;

const addressSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  wilayaCode: z.coerce.number().int().min(1).max(99),
  commune: z.string().trim().min(1).max(120),
  addressLine: z.string().trim().min(1).max(300),
  deliveryType: z.enum(['home', 'desk']),
});

export async function updateProfileAddressAction(input: unknown): Promise<AccountActionResult> {
  const user = await requireUser();
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return failure('invalid_input');

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.fullName,
      address_wilaya_code: parsed.data.wilayaCode,
      address_commune: parsed.data.commune,
      address_line: parsed.data.addressLine,
      address_delivery_type: parsed.data.deliveryType,
    })
    .eq('id', user.id);
  if (error) {
    console.error('[account/profile] update failed:', error.message);
    return failure('update_failed');
  }

  revalidatePath('/account');
  return { ok: true, data: null };
}

const requestOtpSchema = z.object({ phone: z.string().trim().min(8).max(20) });
export type RequestOtpResult = { devCode?: string };

export async function requestPhoneOtpAction(input: unknown): Promise<AccountActionResult<RequestOtpResult>> {
  const user = await requireUser();
  const parsed = requestOtpSchema.safeParse(input);
  if (!parsed.success) return failure('invalid_input');

  const phone = normalizePhone(parsed.data.phone);
  if (!PHONE_RE.test(phone)) return failure('invalid_phone');

  const rlUser = await checkAndConsumeRateLimit('otp_request', `otp_req_user:${user.id}`);
  if (!rlUser.ok) return failure('rate_limited');
  const rlPhone = await checkAndConsumeRateLimit('otp_request', `otp_req_phone:${phone}`);
  if (!rlPhone.ok) return failure('rate_limited');

  const code = generateOtpCode();
  const codeHash = hashOtpCode(code, user.id, phone);

  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.rpc('request_phone_otp', {
    p_profile_id: user.id, p_phone: phone, p_code_hash: codeHash, p_ttl_seconds: OTP_TTL_SECONDS,
  });
  if (error) {
    if (error.message.includes('phone_already_claimed')) return failure('phone_already_claimed');
    console.error('[account/otp] request rpc failed:', error.message);
    return failure('otp_request_failed');
  }

  const sent = await sendOtpSms(phone, code);
  if (!sent.ok) return failure('sms_gateway_not_configured');

  const devCode = process.env.NODE_ENV !== 'production' ? code : undefined;
  return { ok: true, data: { devCode } };
}

const verifyOtpSchema = z.object({ phone: z.string().trim().min(8).max(20), code: z.string().trim().regex(/^\d{6}$/) });
export type VerifyOtpResult = { claimedCount: number; claimedPublicIds: string[] };

export async function verifyPhoneOtpAction(input: unknown): Promise<AccountActionResult<VerifyOtpResult>> {
  const user = await requireUser();
  const parsed = verifyOtpSchema.safeParse(input);
  if (!parsed.success) return failure('invalid_input');

  const phone = normalizePhone(parsed.data.phone);
  if (!PHONE_RE.test(phone)) return failure('invalid_phone');

  const rl = await checkAndConsumeRateLimit('otp_verify', `otp_verify_user:${user.id}`);
  if (!rl.ok) return failure('rate_limited');

  const codeHash = hashOtpCode(parsed.data.code, user.id, phone);
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.rpc('verify_phone_otp', { p_profile_id: user.id, p_phone: phone, p_code_hash: codeHash });

  if (error) {
    const msg = error.message;
    if (msg.includes('no_pending_code') || msg.includes('code_expired')) return failure('code_expired');
    if (msg.includes('too_many_attempts')) return failure('too_many_attempts');
    if (msg.includes('invalid_code')) return failure('invalid_code');
    if (error.code === '23505' || msg.includes('duplicate key')) return failure('phone_already_claimed');
    console.error('[account/otp] verify rpc failed:', msg);
    return failure('otp_verify_failed');
  }

  const row = data as { claimed_count?: number; claimed_public_ids?: string[] } | null;
  revalidatePath('/account');
  revalidatePath('/account/orders');
  return { ok: true, data: { claimedCount: row?.claimed_count ?? 0, claimedPublicIds: row?.claimed_public_ids ?? [] } };
}

const requestTypeSchema = z.enum(['deletion', 'export']);

export async function fileAccountRequestAction(type: unknown, note?: unknown): Promise<AccountActionResult> {
  const user = await requireUser();
  const parsedType = requestTypeSchema.safeParse(type);
  if (!parsedType.success) return failure('invalid_input');
  const parsedNote = typeof note === 'string' ? note.slice(0, 500) : null;

  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.rpc('file_account_request', { p_profile_id: user.id, p_type: parsedType.data, p_note: parsedNote });
  if (error) {
    if (error.message.includes('already_pending')) return failure('already_pending');
    console.error('[account/request] rpc failed:', error.message);
    return failure('request_failed');
  }

  revalidatePath('/account');
  return { ok: true, data: null };
}
