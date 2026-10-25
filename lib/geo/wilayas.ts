import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type WilayaOption = { code: number; nameFr: string; nameAr: string };

export async function listActiveWilayas(): Promise<WilayaOption[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from('wilayas').select('code, name_fr, name_ar').eq('is_active', true).order('code', { ascending: true });
  if (error) throw error;
  return (data as { code: number; name_fr: string; name_ar: string }[]).map((w) => ({ code: w.code, nameFr: w.name_fr, nameAr: w.name_ar }));
}
