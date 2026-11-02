import { describe, it, expect, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth/admin', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
}));

import {
  algiersDayRange,
  isProofPathForOrder,
  parseDashboardMetrics,
  parseOrderFilters,
  proofKindFromPath,
  sanitizeOrderSearch,
} from '@/lib/admin/parsers';
import { hasActiveFilters, ordersQueryString } from '@/lib/admin/filters';
import { amountToCollect, slipPaymentWarning } from '@/lib/admin/slip';
import type { OrderFilters } from '@/lib/admin/types';

const NO_FILTERS: OrderFilters = {
  status: undefined,
  paymentMethod: undefined,
  paymentStatus: undefined,
  wilaya: undefined,
  from: undefined,
  to: undefined,
  q: undefined,
  page: 1,
};

describe('sanitizeOrderSearch', () => {
  it('keeps order references, names and phone numbers', () => {
    expect(sanitizeOrderSearch('RS-20261021-AB12CD34')).toBe('RS-20261021-AB12CD34');
    expect(sanitizeOrderSearch('Amina Benali')).toBe('Amina Benali');
    expect(sanitizeOrderSearch('+213 555 12 34 56')).toBe('+213 555 12 34 56');
    expect(sanitizeOrderSearch('Bélaïd')).toBe('Bélaïd');
  });

  it('removes every character that is meaningful inside a PostgREST or=(...) filter', () => {
    const cleaned = sanitizeOrderSearch('x),status.eq.new,(customer_name.ilike.%a*b_c"\'');
    expect(cleaned).not.toMatch(/[,()%*_.'"]/);
  });

  it('collapses whitespace, trims and caps the length', () => {
    expect(sanitizeOrderSearch('   a    b   ')).toBe('a b');
    expect(sanitizeOrderSearch('a'.repeat(500)).length).toBe(60);
    expect(sanitizeOrderSearch('(),%')).toBe('');
  });
});

describe('parseOrderFilters', () => {
  it('returns safe defaults for empty input', () => {
    expect(parseOrderFilters({})).toEqual(NO_FILTERS);
  });

  it('accepts valid values', () => {
    expect(
      parseOrderFilters({
        status: 'confirmed',
        method: 'whatsapp',
        payment: 'awaiting_verification',
        wilaya: '16',
        from: '2026-10-01',
        to: '2026-10-21',
        q: 'Amina',
        page: '3',
      }),
    ).toEqual({
      status: 'confirmed',
      paymentMethod: 'whatsapp',
      paymentStatus: 'awaiting_verification',
      wilaya: 16,
      from: '2026-10-01',
      to: '2026-10-21',
      q: 'Amina',
      page: 3,
    });
  });

  it('drops anything invalid instead of passing it to the database', () => {
    const f = parseOrderFilters({
      status: "new'; drop table orders;--",
      method: 'bitcoin',
      payment: 'maybe',
      wilaya: '999',
      from: '2026-13-45',
      to: 'yesterday',
      page: '-4',
    });
    expect(f).toEqual(NO_FILTERS);
  });

  it('rejects impossible calendar days', () => {
    expect(parseOrderFilters({ from: '2026-02-30' }).from).toBeUndefined();
    expect(parseOrderFilters({ from: '2026-02-28' }).from).toBe('2026-02-28');
  });

  it('swaps an inverted date range', () => {
    const f = parseOrderFilters({ from: '2026-10-20', to: '2026-10-01' });
    expect(f.from).toBe('2026-10-01');
    expect(f.to).toBe('2026-10-20');
  });

  it('takes the first value of a repeated parameter', () => {
    expect(parseOrderFilters({ status: ['shipped', 'new'] }).status).toBe('shipped');
  });

  it('clamps wilaya to 1..99 and page to >= 1', () => {
    expect(parseOrderFilters({ wilaya: '0' }).wilaya).toBeUndefined();
    expect(parseOrderFilters({ wilaya: '99' }).wilaya).toBe(99);
    expect(parseOrderFilters({ page: '0' }).page).toBe(1);
    expect(parseOrderFilters({ page: 'abc' }).page).toBe(1);
  });
});

describe('algiersDayRange (Africa/Algiers is UTC+01:00, no DST)', () => {
  it('turns inclusive Algiers days into UTC instants [gte, lt)', () => {
    expect(algiersDayRange('2026-10-21', '2026-10-21')).toEqual({
      gte: '2026-10-20T23:00:00.000Z',
      lt: '2026-10-21T23:00:00.000Z',
    });
  });

  it('rolls over month and year ends', () => {
    expect(algiersDayRange(undefined, '2026-12-31').lt).toBe('2026-12-31T23:00:00.000Z');
    expect(algiersDayRange(undefined, '2026-02-28').lt).toBe('2026-02-28T23:00:00.000Z');
  });

  it('supports open-ended ranges', () => {
    expect(algiersDayRange()).toEqual({});
    expect(algiersDayRange('2026-10-01')).toEqual({ gte: '2026-09-30T23:00:00.000Z' });
  });
});

describe('proof helpers', () => {
  it('detects the proof kind from the extension', () => {
    expect(proofKindFromPath('o/abc.PNG')).toBe('image');
    expect(proofKindFromPath('o/abc.jpeg')).toBe('image');
    expect(proofKindFromPath('o/abc.webp')).toBe('image');
    expect(proofKindFromPath('o/abc.pdf')).toBe('pdf');
    expect(proofKindFromPath('o/abc-1729500000000')).toBe('unknown');
    expect(proofKindFromPath('o/abc.exe')).toBe('unknown');
  });

  it('only accepts proofs stored under the order folder', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(isProofPathForOrder(`${id}/file.png`, id)).toBe(true);
    expect(isProofPathForOrder(`22222222-2222-4222-8222-222222222222/file.png`, id)).toBe(false);
    expect(isProofPathForOrder(`${id}/../other/file.png`, id)).toBe(false);
    expect(isProofPathForOrder(`${id}`, id)).toBe(false);
  });
});

describe('parseDashboardMetrics', () => {
  it('maps the RPC payload and fills missing statuses with 0', () => {
    const m = parseDashboardMetrics({
      generated_at: '2026-10-21T10:00:00Z',
      day_start: '2026-10-20T23:00:00Z',
      low_stock_threshold: 3,
      orders_today: 3,
      booked_today: 13000,
      realized_today: 7900,
      orders_30d: 10,
      booked_30d: 90000,
      realized_30d: 50000,
      pending_confirmations: 2,
      proofs_to_verify: 1,
      awaiting_proof: 1,
      orders_by_status: { new: 2, shipped: 1 },
      low_stock_count: 1,
      low_stock_items: [
        { variant_id: 'v1', sku: 'SKU-1', product_name: 'Robe', size: 'M', color: 'Noir', stock: 2 },
        'garbage',
      ],
      revenue_by_day: [{ day: '2026-10-20', revenue: 5000 }],
    });
    expect(m.bookedToday).toBe(13000);
    expect(m.realizedToday).toBe(7900);
    expect(m.ordersByStatus).toEqual({ new: 2, confirmed: 0, shipped: 1, delivered: 0, returned: 0, cancelled: 0 });
    expect(m.lowStockItems).toEqual([
      { variantId: 'v1', sku: 'SKU-1', productName: 'Robe', size: 'M', color: 'Noir', stock: 2 },
    ]);
    expect(m.revenueByDay).toEqual([{ day: '2026-10-20', revenue: 5000 }]);
  });

  it('refuses a payload that is not an object', () => {
    for (const bad of [null, undefined, 'x', 42, [], true]) {
      expect(() => parseDashboardMetrics(bad)).toThrow();
    }
  });
});

describe('ordersQueryString / hasActiveFilters', () => {
  it('is empty without filters and omits page 1', () => {
    expect(ordersQueryString(NO_FILTERS)).toBe('');
    expect(hasActiveFilters(NO_FILTERS)).toBe(false);
  });

  it('round-trips through parseOrderFilters', () => {
    const filters: OrderFilters = {
      ...NO_FILTERS,
      status: 'shipped',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      wilaya: 31,
      from: '2026-10-01',
      to: '2026-10-21',
      q: 'Amina Benali',
      page: 2,
    };
    const qs = ordersQueryString(filters);
    const params = Object.fromEntries(new URLSearchParams(qs.slice(1)));
    expect(parseOrderFilters(params)).toEqual(filters);
    expect(hasActiveFilters(filters)).toBe(true);
  });

  it('applies overrides and lets undefined remove a filter', () => {
    const base: OrderFilters = { ...NO_FILTERS, status: 'new', page: 4 };
    expect(ordersQueryString(base, { page: 5 })).toBe('?status=new&page=5');
    expect(ordersQueryString(base, { status: undefined, page: 1 })).toBe('');
  });
});

describe('shipping slip money rules', () => {
  it('collects the full total for unsettled cash on delivery and WhatsApp orders', () => {
    expect(amountToCollect('cod', 'pending', 7900)).toBe(7900);
    expect(amountToCollect('whatsapp', 'pending', 7900)).toBe(7900);
    expect(amountToCollect('cod', 'paid', 7900)).toBe(0);
    expect(amountToCollect('whatsapp', 'paid', 7900)).toBe(0);
    expect(amountToCollect('chargily', 'paid', 7900)).toBe(0);
    expect(amountToCollect(null, null, 7900)).toBe(7900);
  });

  it('never asks the courier for cash on an unpaid card order; it warns instead', () => {
    expect(amountToCollect('chargily', 'pending', 7900)).toBe(0);
    expect(slipPaymentWarning('chargily', 'pending')).toBe(true);
    expect(slipPaymentWarning('chargily', 'failed')).toBe(true);
    expect(slipPaymentWarning('chargily', 'paid')).toBe(false);
    expect(slipPaymentWarning('cod', 'pending')).toBe(false);
    expect(slipPaymentWarning('whatsapp', 'pending')).toBe(false);
  });

  it('never asks the courier for cash on an unverified prepaid order; it warns instead', () => {
    expect(amountToCollect('chargily', 'awaiting_verification', 7900)).toBe(0);
    expect(slipPaymentWarning('chargily', 'awaiting_verification')).toBe(true);
    expect(slipPaymentWarning('chargily', 'pending')).toBe(true);
    expect(slipPaymentWarning('chargily', 'paid')).toBe(false);
    expect(slipPaymentWarning('cod', 'pending')).toBe(false);
  });
});
