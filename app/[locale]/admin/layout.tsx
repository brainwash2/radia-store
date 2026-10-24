import type { Metadata } from 'next';
import { AdminNav } from '@/components/admin/admin-nav';
import { requireAdminPage } from '@/lib/admin/guard';

export const metadata: Metadata = {
  title: 'Administration — RadiaStore',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-10" suppressHydrationWarning>
      <div className="mb-6 space-y-3 print:hidden">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore · Administration</p>
        <AdminNav />
      </div>
      {children}
    </div>
  );
}
