import 'server-only';
import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import type { Role } from '@/lib/types';

export const ADMIN_USERS_PAGE_SIZE = 25;

export type AdminUserRow = {
  id: string; email: string | null; fullName: string; role: Role;
  phone: string | null; phoneVerified: boolean; ordersCount: number; createdAt: string;
};
export type AdminUserFilters = { q?: string; role?: Role; page: number };
export type AdminUserPage = { rows: AdminUserRow[]; total: number; page: number; pageSize: number; pageCount: number };

type DbRow = {
  id: string; email: string | null; full_name: string; role: Role; phone: string | null;
  phone_verified: boolean; created_at: string; orders_count: number;
};

export async function listAdminUsers(filters: AdminUserFilters): Promise<AdminUserPage> {
  const admin = await requireAdmin();
  const supabase = createSupabaseServiceRoleClient();
  const offset = (filters.page - 1) * ADMIN_USERS_PAGE_SIZE;

  const { data, error } = await supabase.rpc('admin_list_users', {
    p_actor: admin.id,
    p_q: filters.q ?? null,
    p_role: filters.role ?? null,
    p_limit: ADMIN_USERS_PAGE_SIZE,
    p_offset: offset,
  });
  if (error) throw error;

  const row = data as { rows: DbRow[]; total: number };
  const rows: AdminUserRow[] = row.rows.map((r) => ({
    id: r.id, email: r.email, fullName: r.full_name, role: r.role,
    phone: r.phone, phoneVerified: r.phone_verified, ordersCount: r.orders_count, createdAt: r.created_at,
  }));
  const total = row.total;
  return { rows, total, page: filters.page, pageSize: ADMIN_USERS_PAGE_SIZE, pageCount: Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE)) };
}

export type PendingAccountRequest = {
  id: string; profileId: string; profileEmail: string | null; profileName: string;
  type: 'deletion' | 'export'; note: string | null; createdAt: string;
};

export async function listPendingAccountRequests(): Promise<PendingAccountRequest[]> {
  await requireAdmin();
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from('account_requests')
    .select('id, profile_id, type, note, created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(100);
  if (error) throw error;

  const rows = data as { id: string; profile_id: string; type: 'deletion' | 'export'; note: string | null; created_at: string }[];
  if (rows.length === 0) return [];

  const ids = [...new Set(rows.map((r) => r.profile_id))];
  const { data: profiles, error: profilesError } = await supabase.from('profiles').select('id, email, full_name').in('id', ids);
  if (profilesError) throw profilesError;
  const byId = new Map((profiles as { id: string; email: string | null; full_name: string }[]).map((p) => [p.id, p]));

  return rows.map((r) => {
    const profile = byId.get(r.profile_id);
    return {
      id: r.id, profileId: r.profile_id, profileEmail: profile?.email ?? null,
      profileName: profile?.full_name || '—', type: r.type, note: r.note, createdAt: r.created_at,
    };
  });
}
