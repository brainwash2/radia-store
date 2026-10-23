import 'server-only';
import { createHmac, timingSafeEqual } from 'crypto';
import { requireSecret } from '@/lib/auth/secrets';

/**
 * Signed, expiring order-confirmation token.
 *
 * It was previously signed inside `lib/actions/checkout.ts` and never verified
 * anywhere. Extracted here so the SAME code signs it at checkout and verifies it
 * before any BaridiMob proof upload (patch: proof endpoints were reachable by
 * anyone who could guess a public order id).
 *
 * Format is unchanged: base64url(JSON{ publicId, phone, exp, sig }) where
 * sig = HMAC-SHA256(secret, `${publicId}.${phone}.${exp}`) in hex.
 */

export const CONFIRMATION_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function computeSignature(secret: string, publicId: string, phone: string, exp: number): string {
  return createHmac('sha256', secret).update(`${publicId}.${phone}.${exp}`).digest('hex');
}

export function signConfirmationToken(publicId: string, phone: string, now: number = Date.now()): string {
  const secret = requireSecret('AUTOMATION_WEBHOOK_SECRET');
  const exp = now + CONFIRMATION_TOKEN_TTL_MS;
  const sig = computeSignature(secret, publicId, phone, exp);
  return Buffer.from(JSON.stringify({ publicId, phone, exp, sig })).toString('base64url');
}

export type VerifiedConfirmation = { publicId: string; phone: string };

/** Returns the claims, or `null` for anything malformed, expired or forged. */
export function verifyConfirmationToken(
  token: string,
  now: number = Date.now(),
): VerifiedConfirmation | null {
  const secret = requireSecret('AUTOMATION_WEBHOOK_SECRET');
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const { publicId, phone, exp, sig } = parsed as Record<string, unknown>;
  if (
    typeof publicId !== 'string' ||
    typeof phone !== 'string' ||
    typeof exp !== 'number' ||
    typeof sig !== 'string'
  ) {
    return null;
  }
  if (!Number.isFinite(exp) || exp < now) return null;

  const expected = Buffer.from(computeSignature(secret, publicId, phone, exp));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { publicId, phone };
}
