import 'server-only';
import { MeiliSearch } from 'meilisearch';

const client = new MeiliSearch({ host: process.env.MEILISEARCH_URL ?? 'http://localhost:7700', apiKey: process.env.MEILI_MASTER_KEY });
const INDEX = 'products';

export type SearchableProduct = {
  id: string; slug: string; name_fr: string; name_ar: string; description_fr: string; description_ar: string;
  category_slug: string; price: number; sale_price: number | null; is_active: boolean;
};

export async function indexProduct(doc: SearchableProduct): Promise<void> {
  await client.index(INDEX).addDocuments([doc], { primaryKey: 'id' });
}
export async function removeProductFromIndex(id: string): Promise<void> {
  await client.index(INDEX).deleteDocument(id);
}
export async function searchProducts(query: string, limit = 24): Promise<{ id: string; slug: string }[]> {
  const result = await client.index(INDEX).search(query, {
    limit,
    filter: 'is_active = true',
    attributesToRetrieve: ['id', 'slug'],
  });
  return result.hits as { id: string; slug: string }[];
}
