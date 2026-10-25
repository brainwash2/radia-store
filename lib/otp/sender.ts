import 'server-only';

export type OtpSendResult = { ok: boolean; error?: string };

export async function sendOtpSms(phone: string, code: string): Promise<OtpSendResult> {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[otp/dev] SMS to ${phone}: your RadiaStore code is ${code}`);
    return { ok: true };
  }
  console.error('[otp] No SMS/WhatsApp gateway configured. Refusing to silently drop the code.');
  return { ok: false, error: 'sms_gateway_not_configured' };
}
