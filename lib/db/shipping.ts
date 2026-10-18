import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
export type DeliveryType = 'home' | 'desk';
export type UnknownWilayaReason = 'unknown' | 'inactive' | 'missing_rate' | 'invalid_input';
export class UnknownWilayaError extends Error {
  constructor(public readonly wilayaCode: number, public readonly reason: UnknownWilayaReason) {
    super(`Unknown wilaya (${wilayaCode}): ${reason}`); this.name = 'UnknownWilayaError';
  }
}
export async function getShippingFee(wilayaCode: number, deliveryType: DeliveryType): Promise<number> {
  if (!Number.isInteger(wilayaCode) || wilayaCode < 1 || wilayaCode > 999) throw new UnknownWilayaError(wilayaCode, 'invalid_input');
  if (deliveryType !== 'home' && deliveryType !== 'desk') throw new UnknownWilayaError(wilayaCode, 'invalid_input');
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('get_shipping_fee', { p_wilaya_code: wilayaCode, p_delivery_type: deliveryType });
  if (error) {
    const msg = error.message ?? '';
    if (msg.includes('unknown_wilaya')) throw new UnknownWilayaError(wilayaCode, 'unknown');
    if (msg.includes('inactive_wilaya')) throw new UnknownWilayaError(wilayaCode, 'inactive');
    if (msg.includes('missing_shipping_rate')) throw new UnknownWilayaError(wilayaCode, 'missing_rate');
    throw error;
  }
  if (typeof data !== 'number' || !Number.isFinite(data) || data < 0) throw new UnknownWilayaError(wilayaCode, 'missing_rate');
  return data;
}
