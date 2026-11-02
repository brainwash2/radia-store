'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardMetricsSection } from '@/components/admin/dashboard-metrics';
import type { DashboardMetrics } from '@/lib/admin/types';

async function fetchMetrics(): Promise<DashboardMetrics> {
  const res = await fetch('/api/admin/metrics');
  if (!res.ok) throw new Error('Failed to fetch metrics');
  return res.json();
}

export function DashboardClient({ initialData }: { initialData: DashboardMetrics }) {
  const { data, isFetching } = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: fetchMetrics,
    initialData,
    staleTime: 30_000,
  });

  return <DashboardMetricsSection data={data} isFetching={isFetching} />;
}
