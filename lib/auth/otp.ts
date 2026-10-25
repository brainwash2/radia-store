import 'server-only';
import { randomInt, createHmac } from 'crypto';
import { requireSecret } from '@/lib/auth/secrets';

export const OTP_TTL_SECONDS = 10 * 60;
export const OTP_LENGTH = 6;

export function generateOtpCode(): string {
  return String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
}

export function hashOtpCode(code: string, profileId: string, phone: string): string {
  const secret = requireSecret('AUTOMATION_WEBHOOK_SECRET');
  return createHmac('sha256', secret).update(`${profileId}.${phone}.${code}`).digest('hex');
}
