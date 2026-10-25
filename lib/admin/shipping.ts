import 'server-only';
import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

export type AdminShippingRow = {
  wilayaCode: number;
  nameFr: string;
  nameAr: string;
  isActive: boolean;
  homeFee: number | null;
  deskFee: number | null;
  updatedAt: string | null;
};

type DbRow = {
  code: number;
  name_fr: string;
  name_ar: string;
  is_active: boolean;
  shipping_rates: { home_fee: number; desk_fee: number; updated_at: string } | null;
};

export async function listAdminShippingRates(): Promise<AdminShippingRow[]> {
  await requireAdmin();
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from('wilayas')
    .select('code, name_fr, name_ar, is_active, shipping_rates(home_fee, desk_fee, updated_at)')
    .order('code', { ascending: true });
  if (error) throw error;

  return (data as unknown as DbRow[]).map((w) => ({
    wilayaCode: w.code,
    nameFr: w.name_fr,
    nameAr: w.name_ar,
    isActive: w.is_active,
    homeFee: w.shipping_rates?.home_fee ?? null,
    deskFee: w.shipping_rates?.desk_fee ?? null,
    updatedAt: w.shipping_rates?.updated_at ?? null,
  }));
}
