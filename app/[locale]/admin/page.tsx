import { requireAdminPage } from '@/lib/admin/guard';
import { getDashboardMetrics } from '@/lib/admin/orders';
import { DashboardClient } from '@/components/admin/dashboard-client';

export default async function AdminDashboardPage() {
  await requireAdminPage();
  const initialData = await getDashboardMetrics();

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Tableau de bord</h1>
      </header>
      <DashboardClient initialData={initialData} />
    </div>
  );
}
