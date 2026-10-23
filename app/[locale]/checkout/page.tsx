import { CheckoutPage } from '@/components/checkout-page';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Wilaya } from '@/lib/types';
type WilayaRow = { code: number; name_fr: string; name_ar: string };
export default async function CheckoutRoute() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from('wilayas').select('code, name_fr, name_ar').eq('is_active', true).order('code', { ascending: true });
  if (error) throw error;
  const wilayas: Wilaya[] = ((data ?? []) as unknown as WilayaRow[]).map((w) => ({ code: w.code, name: w.name_fr, arName: w.name_ar }));
  return <CheckoutPage wilayas={wilayas} />;
}
