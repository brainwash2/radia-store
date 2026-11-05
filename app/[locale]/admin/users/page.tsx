import { Suspense } from 'react';
import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminUsers, listPendingAccountRequests } from '@/lib/admin/users';
import { AdminUsersClient } from '@/components/admin/admin-users-client';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminUsersPage({ searchParams }: Props) {
  const admin = await requireAdminPage();
  const sp = await searchParams;
  const page = Number(sp.page || 1);

  const [userPage, pendingRequests] = await Promise.all([
    listAdminUsers({ page }),
    listPendingAccountRequests(),
  ]);

  return (
    <Suspense fallback={<div className="p-10 text-center animate-pulse">Chargement des utilisateurs...</div>}>
      <AdminUsersClient initialData={{ userPage, pendingRequests, currentAdminId: admin.id }} />
    </Suspense>
  );
}
