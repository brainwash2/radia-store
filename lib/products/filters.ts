// Shared by the server-rendered shop page AND the client /api/products route
// (used by ShopClient's TanStack Query layer) — one parser, one behavior.
// Pure module, no 'server-only': it must be importable from client components.
import type { ProductFilters } from './queries';

export type RawProductSearchParams = {
  category?: string;
  size?: string;
  color?: string;
  min?: string;
  max?: string;
  sort?: string;
  q?: string;
};

export function parseProductFilters(sp: RawProductSearchParams): ProductFilters {
  const toNum = (v?: string) => {
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const sort =
    sp.sort === 'new' || sp.sort === 'best' || sp.sort === 'asc' || sp.sort === 'desc'
      ? sp.sort
      : undefined;
  return {
    category: sp.category || undefined,
    size: sp.size || undefined,
    color: sp.color || undefined,
    minPrice: toNum(sp.min),
    maxPrice: toNum(sp.max),
    sort,
    q: sp.q || undefined,
  };
}

export function productFiltersToSearchParams(filters: ProductFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.size) params.set('size', filters.size);
  if (filters.color) params.set('color', filters.color);
  if (filters.minPrice !== undefined) params.set('min', String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set('max', String(filters.maxPrice));
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.q) params.set('q', filters.q);
  return params;
}
