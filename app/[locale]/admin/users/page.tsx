import { requireAdminPage } from '@/lib/admin/guard';
import { listAdminUsers, listPendingAccountRequests } from '@/lib/admin/users';
import { AdminUsersTable } from '@/components/admin/users-table';
import { AccountRequestsQueue } from '@/components/admin/account-requests-queue';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function parsePage(raw: string | string[] | undefined): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = v !== undefined ? Number(v) : 1;
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export default async function AdminUsersPage({ searchParams }: Props) {
  const admin = await requireAdminPage();
  const sp = await searchParams;
  const page = parsePage(sp.page);

  const [userPage, pendingRequests] = await Promise.all([listAdminUsers({ page }), listPendingAccountRequests()]);

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Utilisateurs & rôles</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {userPage.total} utilisateur{userPage.total > 1 ? 's' : ''} · page {userPage.page} sur {userPage.pageCount}
        </p>
      </header>

      <AdminUsersTable rows={userPage.rows} page={userPage.page} pageCount={userPage.pageCount} currentAdminId={admin.id} />

      <section className="space-y-3 rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
        <h2 className="font-serif text-xl">Demandes RGPD / Loi 18-05</h2>
        <AccountRequestsQueue requests={pendingRequests} />
      </section>
    </div>
  );
}
