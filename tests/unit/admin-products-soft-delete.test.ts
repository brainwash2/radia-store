import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('server-only', () => ({}));

const mockRequireAdmin = vi.fn();
const eqSpy = vi.fn();
let rows: unknown[] = [];

vi.mock('@/lib/auth/admin', () => ({ requireAdmin: () => mockRequireAdmin() }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
  createSupabaseServiceRoleClient: () => ({
    from: () => {
      const b = {
        select: () => b,
        eq: (column: string, value: unknown) => {
          eqSpy(column, value);
          return b;
        },
        order: () => Promise.resolve({ data: rows, error: null }),
      };
      return b;
    },
  }),
}));

import { listAdminProducts } from '@/lib/products/queries';

beforeEach(() => {
  mockRequireAdmin.mockReset();
  mockRequireAdmin.mockResolvedValue({ id: 'admin', email: 'a@test.local', role: 'admin' });
  eqSpy.mockReset();
  rows = [];
});

describe('listAdminProducts (soft-delete regression)', () => {
  it('excludes soft-deleted products: service_role bypasses RLS, so the filter must be explicit', async () => {
    await listAdminProducts();
    expect(eqSpy).toHaveBeenCalledWith('is_active', true);
  });

  it('requires an admin', async () => {
    mockRequireAdmin.mockRejectedValue(new Error('forbidden'));
    await expect(listAdminProducts()).rejects.toThrow('forbidden');
    expect(eqSpy).not.toHaveBeenCalled();
  });

  it('sorts images by sort_order', async () => {
    rows = [{ id: 'p1', images: [{ path: 'b', sort_order: 2 }, { path: 'a', sort_order: 1 }] }];
    const [product] = await listAdminProducts();
    expect(product.images.map((i) => i.path)).toEqual(['a', 'b']);
  });
});
