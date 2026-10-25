import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { configureIndex, indexProduct, type SearchableProduct } from '../lib/search/meilisearch';

async function main() {
  console.log('Configuring Meilisearch index…');
  await configureIndex();

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data, error } = await supabase
    .from('active_products_summary')
    .select('id, slug, name_fr, name_ar, description_fr, description_ar, category_slug, price, sale_price');
  if (error) throw error;

  const docs = (data as (SearchableProduct & { id: string })[]).map((p) => ({ ...p, is_active: true }));
  console.log(`Indexing ${docs.length} products…`);
  for (const doc of docs) await indexProduct(doc);
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
