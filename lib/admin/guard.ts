import 'server-only';

import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/admin';
import type { CurrentUser } from '@/lib/auth/session';
import { UnauthorizedError } from '@/lib/auth/require-user';

/**
 * Admin gate for PAGES and LAYOUTS: anonymous users and customers get a 404 so
 * the admin surface leaks nothing (Step 4 invariant).
 *
 * Every admin page must call this itself. A layout check alone is not enough:
 * Next.js does not re-render a shared layout when navigating between sibling
 * pages, so the page (and every data function it calls) re-checks.
 */
export async function requireAdminPage(): Promise<CurrentUser> {
  try {
    return await requireAdmin();
  } catch (err) {
    if (err instanceof UnauthorizedError) notFound();
    throw err;
  }
}
