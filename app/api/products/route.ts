// Public, read-only catalog endpoint backing ShopClient's TanStack Query layer.
// No trust-boundary concern: reads only (same data the SSR shop page reads via
// the already-cached `listProducts`), never touches price/stock/orders.
import { NextRequest, NextResponse } from 'next/server';
import { listProducts } from '@/lib/products/queries';
import { parseProductFilters } from '@/lib/products/filters';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const filters = parseProductFilters({
    category: sp.get('category') ?? undefined,
    size: sp.get('size') ?? undefined,
    color: sp.get('color') ?? undefined,
    min: sp.get('min') ?? undefined,
    max: sp.get('max') ?? undefined,
    sort: sp.get('sort') ?? undefined,
    q: sp.get('q') ?? undefined,
  });

  try {
    const products = await listProducts(filters);
    return NextResponse.json({ products });
  } catch (err) {
    console.error('[api/products] listProducts failed:', err);
    return NextResponse.json({ error: 'Impossible de charger les produits.' }, { status: 500 });
  }
}
