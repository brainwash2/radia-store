import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { OrderStatus } from '@/lib/types';
import {
  ACTION_LABELS_FR,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  STATUS_LABELS_FR,
  canTransition,
  confirmationBlockedByPayment,
  isOrderStatus,
  isTerminalStatus,
  nextStatuses,
  transitionRestocks,
} from '@/lib/orders/transitions';

/** The business rule, written out independently of the implementation. */
const EXPECTED: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: [],
  returned: [],
  cancelled: [],
};

describe('order status transition matrix', () => {
  it('allows exactly the intended transitions (all 36 from/to pairs)', () => {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        const allowed = EXPECTED[from].includes(to);
        expect(canTransition(from, to), `${from} -> ${to}`).toBe(allowed);
      }
    }
  });

  it('never allows a status to transition to itself', () => {
    for (const s of ORDER_STATUSES) expect(canTransition(s, s)).toBe(false);
  });

  it('has delivered, returned and cancelled as terminal states', () => {
    expect(ORDER_STATUSES.filter(isTerminalStatus).sort()).toEqual(['cancelled', 'delivered', 'returned']);
    for (const s of ['delivered', 'returned', 'cancelled'] as const) expect(nextStatuses(s)).toEqual([]);
  });

  it('cannot skip steps or go backwards', () => {
    expect(canTransition('new', 'shipped')).toBe(false);
    expect(canTransition('new', 'delivered')).toBe(false);
    expect(canTransition('confirmed', 'delivered')).toBe(false);
    expect(canTransition('shipped', 'cancelled')).toBe(false);
    expect(canTransition('confirmed', 'new')).toBe(false);
    expect(canTransition('shipped', 'confirmed')).toBe(false);
  });

  it('restocks only on cancel and return', () => {
    expect(ORDER_STATUSES.filter(transitionRestocks).sort()).toEqual(['cancelled', 'returned']);
  });

  it('has a French label for every status and every action', () => {
    for (const s of ORDER_STATUSES) {
      expect(STATUS_LABELS_FR[s].length).toBeGreaterThan(0);
      expect(ACTION_LABELS_FR[s].length).toBeGreaterThan(0);
    }
  });

  it('isOrderStatus accepts known statuses only', () => {
    for (const s of ORDER_STATUSES) expect(isOrderStatus(s)).toBe(true);
    for (const bad of ['', 'NEW', 'teleported', 42, null, undefined, {}]) expect(isOrderStatus(bad)).toBe(false);
  });
});

describe('prepaid orders cannot be confirmed before the payment is verified', () => {
  it('blocks Chargily until paid', () => {
    for (const method of ['chargily'] as const) {
      for (const status of ['pending', 'awaiting_verification', 'failed', 'refunded'] as const) {
        expect(confirmationBlockedByPayment(method, status), `${method}/${status}`).toBe(true);
      }
      expect(confirmationBlockedByPayment(method, 'paid')).toBe(false);
    }
  });

  it('never blocks cash on delivery, nor an order without payment data', () => {
    for (const status of ['pending', 'awaiting_verification', 'paid', 'failed', 'refunded'] as const) {
      expect(confirmationBlockedByPayment('cod', status)).toBe(false);
      expect(confirmationBlockedByPayment('whatsapp', status)).toBe(false);
    }
    expect(confirmationBlockedByPayment(null, null)).toBe(false);
  });
});

describe('TypeScript matrix mirrors the SQL matrix (drift guard)', () => {
  const sql = readFileSync(join(process.cwd(), 'supabase/migrations/0019_admin_ops.sql'), 'utf8');
  const start = sql.indexOf('create or replace function public.order_transition_allowed');
  const end = sql.indexOf('revoke all on function public.order_transition_allowed');

  it('finds the SQL function in the migration', () => {
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
  });

  it('declares the same allowed targets for every status', () => {
    const body = sql.slice(start, end);
    const fromSql: Record<string, string[]> = {};
    for (const m of body.matchAll(/when '(\w+)'\s+then p_to in \(([^)]*)\)/g)) {
      fromSql[m[1]] = m[2].split(',').map((v) => v.trim().replace(/'/g, ''));
    }

    for (const from of ORDER_STATUSES) {
      const targets = ORDER_TRANSITIONS[from];
      if (targets.length === 0) {
        // Terminal in TypeScript => must fall through to `else false` in SQL.
        expect(fromSql[from], `${from} must not have a "when" branch in SQL`).toBeUndefined();
      } else {
        expect([...(fromSql[from] ?? [])].sort(), `SQL targets for ${from}`).toEqual([...targets].sort());
      }
    }
  });
});
