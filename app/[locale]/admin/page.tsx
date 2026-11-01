import { Suspense } from 'react';
import { requireAdminPage } from '@/lib/admin/guard';
import { DashboardMetricsSection } from '@/components/admin/dashboard-metrics';
import { DashboardSkeleton } from '@/components/admin/dashboard-skeleton';

export default async function AdminDashboardPage() {
  await requireAdminPage();

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Tableau de bord</h1>
      </header>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardMetricsSection />
      </Suspense>
    </div>
  );
}
