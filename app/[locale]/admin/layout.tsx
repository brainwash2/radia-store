import type { Metadata } from 'next';
import { AdminNav } from '@/components/admin/admin-nav';
import { requireAdminPage } from '@/lib/admin/guard';

export const metadata: Metadata = {
  title: 'Administration — RadiaStore',
  robots: { index: false, follow: false },
};

/**
 * Shared shell of the admin area.
 *
 * Authorization: anonymous users and customers get a 404 (Step 4 invariant). This check
 * is a first line only: Next.js does not re-render a layout when navigating between
 * sibling pages, so EVERY admin page and EVERY data function re-checks `requireAdmin()`.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-10">
      <div className="mb-6 space-y-3 print:hidden">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore · Administration</p>
        <AdminNav />
      </div>
      {children}
    </div>
  );
}
