import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { listAdminShippingRates } from '@/lib/admin/shipping';

export async function GET() {
  try {
    await requireAdmin();
    const data = await listAdminShippingRates();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
