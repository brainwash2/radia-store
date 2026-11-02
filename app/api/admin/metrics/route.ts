import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { getDashboardMetrics } from '@/lib/admin/orders';

export async function GET() {
  try {
    await requireAdmin();
    const metrics = await getDashboardMetrics();
    return NextResponse.json(metrics);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
