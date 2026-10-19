import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('server-only', () => ({}));

const getUser = vi.fn();
const from = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: () => ({ auth: { getUser }, from }),
}));

import { requireAdmin } from '@/lib/auth/admin';
import { requireUser, UnauthorizedError } from '@/lib/auth/require-user';

beforeEach(() => { getUser.mockReset(); from.mockReset(); });

function mockProfile(role: 'admin' | 'customer' | null) {
  const row = role === null ? null : { role };
  from.mockReturnValue({
    select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: row, error: null }) }) }),
  });
}

describe('requireAdmin', () => {
  it('throws unauthenticated when there is no user', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireAdmin()).rejects.toMatchObject({ name: 'UnauthorizedError', reason: 'unauthenticated' });
  });
  it('throws forbidden when the user is a customer', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'c@test' } }, error: null });
    mockProfile('customer');
    await expect(requireAdmin()).rejects.toMatchObject({ name: 'UnauthorizedError', reason: 'forbidden' });
  });
  it('resolves with the admin user', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'a@test' } }, error: null });
    mockProfile('admin');
    await expect(requireAdmin()).resolves.toEqual({ id: 'u1', email: 'a@test', role: 'admin' });
  });
});

describe('requireUser', () => {
  it('throws unauthenticated when there is no user', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
