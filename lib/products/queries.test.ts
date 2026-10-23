import { describe, it, expect, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  rowToProduct,
  matchesSize,
  matchesColor,
  matchesPriceRange,
  imageUrlFromPath,
} from './queries';
import type { Product } from '@/lib/types';

const baseProduct: Product = {
  id: 'p1',
  slug: 'robe-test',
  name: { fr: 'Robe test', ar: 'فستان تجريبي' },
  description: { fr: 'desc', ar: 'وصف' },
  price: 5000,
  category: 'women',
  sizes: ['S', 'M'],
  colors: [
    { name: { fr: 'Noir', ar: 'أسود' }, hex: '#1a1a1a' },
    { name: { fr: 'Beige', ar: 'بيج' }, hex: '#e8dccc' },
  ],
  variants: [
    { id: 'v1', size: 'S', color: 'Noir', stock: 3 },
    { id: 'v2', size: 'M', color: 'Noir', stock: 0 },
  ],
  images: ['https://example.com/a.jpg'],
  isNew: true,
  isBestSeller: false,
};

describe('matchesSize', () => {
  it('returns true for an existing size', () => {
    expect(matchesSize(baseProduct, 'S')).toBe(true);
  });
  it('returns false for a missing size', () => {
    expect(matchesSize(baseProduct, 'XL')).toBe(false);
  });
});

describe('matchesColor', () => {
  it('matches by hex', () => {
    expect(matchesColor(baseProduct, '#1a1a1a')).toBe(true);
  });
  it('rejects unknown hex', () => {
    expect(matchesColor(baseProduct, '#000000')).toBe(false);
  });
});

describe('matchesPriceRange', () => {
  it('uses sale price when present', () => {
    const p: Product = { ...baseProduct, salePrice: 3800 };
    expect(matchesPriceRange(p, 3000, 4000)).toBe(true);
    expect(matchesPriceRange(p, 4000, 6000)).toBe(false); 
  });
  it('uses price when sale price is absent', () => {
    expect(matchesPriceRange(baseProduct, 4500, 5500)).toBe(true);
    expect(matchesPriceRange(baseProduct, 0, 4000)).toBe(false);
  });
  it('handles undefined bounds', () => {
    expect(matchesPriceRange(baseProduct)).toBe(true);
    expect(matchesPriceRange(baseProduct, 5000)).toBe(true);
    expect(matchesPriceRange(baseProduct, undefined, 5000)).toBe(true);
  });
});

describe('imageUrlFromPath', () => {
  it('builds a public bucket URL', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://abc.supabase.co';
    expect(imageUrlFromPath('foo/bar.jpg')).toBe(
      'https://abc.supabase.co/storage/v1/object/public/product-images/foo/bar.jpg',
    );
  });
});

describe('rowToProduct', () => {
  const row = {
    id: 'id-1',
    slug: 'robe-florale-cream',
    name_fr: 'Robe florale crème',
    name_ar: 'فستان مزهر كريمي',
    description_fr: 'desc fr',
    description_ar: 'desc ar',
    price: 4800,
    sale_price: 3800,
    is_new: true,
    is_best_seller: false,
    category: { id: 'c1', slug: 'women', name_fr: 'Femme', name_ar: 'نساء' },
    variants: [
      { id: 'v3', size: 'M', color_name_fr: 'Beige', color_name_ar: 'بيج', color_hex: '#e8dccc', sku: null, stock: 8 },
      { size: 'S', color_name_fr: 'Beige', color_name_ar: 'بيج', color_hex: '#e8dccc', sku: null, stock: 5 },
      { size: 'S', color_name_fr: 'Noir', color_name_ar: 'أسود', color_hex: '#1a1a1a', sku: null, stock: 2 },
    ],
    images: [
      { path: 'b.jpg', sort_order: 1, alt_fr: null, alt_ar: null },
      { path: 'a.jpg', sort_order: 0, alt_fr: null, alt_ar: null },
    ],
  };

  it('maps all fields with correct types', () => {
    const p = rowToProduct(row as never);
    expect(p.id).toBe('id-1');
    expect(p.slug).toBe('robe-florale-cream');
    expect(p.name).toEqual({ fr: 'Robe florale crème', ar: 'فستان مزهر كريمي' });
    expect(p.salePrice).toBe(3800);
    expect(p.category).toBe('women');
    expect(p.isNew).toBe(true);
    expect(p.isBestSeller).toBe(false);
  });

  it('deduplicates sizes and colors and sorts sizes canonically', () => {
    const p = rowToProduct(row as never);
    // Changed from ['M', 'S'] to ['S', 'M'] because sortSizes puts S before M
    expect(p.sizes).toEqual(['S', 'M']);
    expect(p.colors.map((c) => c.hex)).toEqual(['#e8dccc', '#1a1a1a']);
  });

  it('orders images by sort_order and builds full URLs', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://abc.supabase.co';
    const p = rowToProduct(row as never);
    expect(p.images).toEqual([
      'https://abc.supabase.co/storage/v1/object/public/product-images/a.jpg',
      'https://abc.supabase.co/storage/v1/object/public/product-images/b.jpg',
    ]);
  });

  it('maps sale_price null to undefined', () => {
    const p = rowToProduct({ ...row, sale_price: null } as never);
    expect(p.salePrice).toBeUndefined();
  });
});
