import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { listAdminOrders } from '@/lib/admin/orders';
import { parseOrderFilters } from '@/lib/admin/parsers';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const sp = request.nextUrl.searchParams;
    const filters = parseOrderFilters({
      status: sp.get('status') ?? undefined,
      method: sp.get('method') ?? undefined,
      payment: sp.get('payment') ?? undefined,
      wilaya: sp.get('wilaya') ?? undefined,
      from: sp.get('from') ?? undefined,
      to: sp.get('to') ?? undefined,
      q: sp.get('q') ?? undefined,
      page: sp.get('page') ?? undefined,
    });

    const result = await listAdminOrders(filters);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
