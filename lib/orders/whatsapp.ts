import 'server-only';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import { formatPrice, generateWhatsAppUrl } from '@/lib/format';

const NUMBER_RE = /^[0-9]{9,15}$/;

export async function getStoreWhatsAppNumber(): Promise<string | null> {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from('settings').select('value').eq('key', 'whatsapp_number').eq('is_public', true).maybeSingle();
  if (error || !data) return null;
  const digits = String(data.value).replace(/[^0-9]/g, '');
  return NUMBER_RE.test(digits) ? digits : null;
}

type Row = { public_id: string; customer_name: string; total: number; wilaya_name_fr: string; commune: string; order_items: { product_name_fr: string; size: string; color_name_fr: string; quantity: number }[] | null; };

export async function buildWhatsAppOrderUrl(publicId: string, number: string): Promise<string | null> {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from('orders').select('public_id, customer_name, total, wilaya_name_fr, commune, order_items(product_name_fr, size, color_name_fr, quantity)').eq('public_id', publicId).maybeSingle();
  if (error || !data) return null;
  const row = data as unknown as Row;
  const lines = (row.order_items ?? []).slice(0, 12).map((i) => `- ${i.product_name_fr} × ${i.quantity} (${i.size}, ${i.color_name_fr})`);
  const message = [`Bonjour RadiaStore, je confirme ma commande ${row.public_id}.`, 'Articles :', ...lines, `Total : ${formatPrice(row.total)} (livraison incluse)`, `Client : ${row.customer_name} — ${row.wilaya_name_fr}, ${row.commune}`].join('\n');
  return generateWhatsAppUrl(number, message);
}
