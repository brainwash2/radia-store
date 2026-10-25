import 'server-only';
import { MeiliSearch } from 'meilisearch';

const INDEX = 'products';

function getClient(): MeiliSearch | null {
  const host = process.env.MEILISEARCH_URL;
  if (!host) return null;
  return new MeiliSearch({ host, apiKey: process.env.MEILI_MASTER_KEY });
}

export type SearchableProduct = {
  id: string; slug: string; name_fr: string; name_ar: string; description_fr: string; description_ar: string;
  category_slug: string; price: number; sale_price: number | null; is_active: boolean;
};

export async function indexProduct(doc: SearchableProduct): Promise<void> {
  const client = getClient();
  if (!client) return;
  try {
    await client.index(INDEX).addDocuments([doc], { primaryKey: 'id' });
  } catch (err) {
    console.error('[search] indexProduct failed:', err);
  }
}

export async function removeProductFromIndex(id: string): Promise<void> {
  const client = getClient();
  if (!client) return;
  try {
    await client.index(INDEX).deleteDocument(id);
  } catch (err) {
    console.error('[search] removeProductFromIndex failed:', err);
  }
}

export async function searchProducts(query: string, limit = 24): Promise<{ id: string; slug: string }[] | null> {
  const client = getClient();
  if (!client) return null;
  try {
    const result = await client.index(INDEX).search(query, {
      limit,
      filter: 'is_active = true',
      attributesToRetrieve: ['id', 'slug'],
    });
    return result.hits as { id: string; slug: string }[];
  } catch (err) {
    console.error('[search] searchProducts failed, caller should fall back:', err);
    return null;
  }
}

export async function configureIndex(): Promise<void> {
  const client = getClient();
  if (!client) throw new Error('MEILISEARCH_URL not set');
  await client.index(INDEX).updateSearchableAttributes(['name_fr', 'name_ar', 'description_fr', 'description_ar']);
  await client.index(INDEX).updateFilterableAttributes(['category_slug', 'is_active', 'price']);
}
