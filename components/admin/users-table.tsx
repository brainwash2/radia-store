'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { type ColumnDef } from '@tanstack/react-table';
import { AdminDataTable } from '@/components/admin/data-table';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/admin/format';
import { setUserRoleAction } from '@/lib/actions/admin-users';
import type { AdminUserRow } from '@/lib/admin/users';

const ROLE_ERRORS: Record<string, string> = {
  cannot_change_own_role: 'Vous ne pouvez pas changer votre propre rôle.',
  last_admin: 'Impossible de retirer le dernier administrateur.',
  user_not_found: 'Utilisateur introuvable.',
  unauthorized: 'Action réservée aux administrateurs.',
};

export function AdminUsersTable({ rows, page, pageCount, currentAdminId }: { rows: AdminUserRow[]; page: number; pageCount: number; currentAdminId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  const goToPage = (next: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(next));
    router.push(`${pathname}?${params.toString()}`);
  };

  const toggleRole = (user: AdminUserRow) => {
    const nextRole = user.role === 'admin' ? 'customer' : 'admin';
    setBusyId(user.id);
    startTransition(async () => {
      const result = await setUserRoleAction({ userId: user.id, role: nextRole });
      if (!result.ok) toast.error(ROLE_ERRORS[result.error] ?? 'Une erreur est survenue.');
      else toast.success(`${user.fullName || user.email} est maintenant ${nextRole === 'admin' ? 'administrateur' : 'client'}.`);
      setBusyId(null);
    });
  };

  const columns = useMemo<ColumnDef<AdminUserRow>[]>(
    () => [
      {
        id: 'user',
        header: 'Utilisateur',
        accessorFn: (r) => r.fullName || r.email || r.id,
        cell: ({ row }) => (
          <>
            <p className="font-medium">{row.original.fullName || '—'}</p>
            <p className="text-xs text-muted-foreground">{row.original.email}</p>
          </>
        ),
      },
      {
        id: 'phone',
        header: 'Téléphone',
        accessorKey: 'phone',
        cell: ({ row }) =>
          row.original.phone ? (
            <span>
              {row.original.phone} {row.original.phoneVerified ? <span className="text-emerald-600">✓</span> : <span className="text-muted-foreground">(non vérifié)</span>}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      { id: 'orders', header: 'Commandes', accessorKey: 'ordersCount' },
      {
        id: 'role',
        header: 'Rôle',
        accessorKey: 'role',
        cell: ({ getValue }) => (
          <span className={getValue() === 'admin' ? 'font-medium text-primary' : ''}>{getValue() === 'admin' ? 'Administrateur' : 'Client'}</span>
        ),
      },
      { id: 'createdAt', header: 'Inscrit le', accessorKey: 'createdAt', cell: ({ getValue }) => formatDate(getValue() as string) },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({ row }) => {
          const user = row.original;
          if (user.id === currentAdminId) return <span className="text-xs text-muted-foreground">Vous</span>;
          return (
            <Button type="button" variant="outline" size="sm" disabled={pending && busyId === user.id} onClick={() => toggleRole(user)}>
              {user.role === 'admin' ? 'Rétrograder' : 'Promouvoir admin'}
            </Button>
          );
        },
      },
    ],
    [currentAdminId, pending, busyId],
  );

  return (
    <AdminDataTable columns={columns} data={rows} page={page} pageCount={pageCount} onPageChange={goToPage} getRowId={(row) => row.id} emptyMessage="Aucun utilisateur." />
  );
}
