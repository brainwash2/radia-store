import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { listAdminUsers, listPendingAccountRequests } from '@/lib/admin/users';

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const page = Number(request.nextUrl.searchParams.get('page') || 1);
    const [userPage, pendingRequests] = await Promise.all([
      listAdminUsers({ page }),
      listPendingAccountRequests()
    ]);
    return NextResponse.json({ userPage, pendingRequests, currentAdminId: admin.id });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
