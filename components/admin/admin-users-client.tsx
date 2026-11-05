'use client';

import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { AdminUsersTable } from '@/components/admin/users-table';
import { AccountRequestsQueue } from '@/components/admin/account-requests-queue';
import type { AdminUserPage, PendingAccountRequest } from '@/lib/admin/users';
import { Loader2 } from 'lucide-react';

type ApiResponse = { userPage: AdminUserPage; pendingRequests: PendingAccountRequest[]; currentAdminId: string };

async function fetchUsers(page: number): Promise<ApiResponse> {
  const res = await fetch(`/api/admin/users?page=${page}`);
  if (!res.ok) throw new Error('Failed');
  return res.json();
}

export function AdminUsersClient({ initialData }: { initialData: ApiResponse }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get('page') || 1);

  const { data, isFetching } = useQuery({
    queryKey: ['admin-users', page],
    queryFn: () => fetchUsers(page),
    initialData,
    placeholderData: keepPreviousData,
  });

  const goToPage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', String(nextPage));
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl flex items-center gap-3">
          Utilisateurs & rôles
          {isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {data.userPage.total} utilisateur{data.userPage.total > 1 ? 's' : ''} · page {data.userPage.page} sur {data.userPage.pageCount}
        </p>
      </header>

      <AdminUsersTable
        rows={data.userPage.rows}
        page={data.userPage.page}
        pageCount={data.userPage.pageCount}
        currentAdminId={data.currentAdminId}
        onPageChange={goToPage}
      />

      <section className="space-y-3 rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
        <h2 className="font-serif text-xl">Demandes RGPD / Loi 18-05</h2>
        <AccountRequestsQueue requests={data.pendingRequests} />
      </section>
    </div>
  );
}
