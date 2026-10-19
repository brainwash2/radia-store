import 'server-only';

import { getCurrentUser, type CurrentUser } from '@/lib/auth/session';
import { UnauthorizedError } from '@/lib/auth/require-user';

/**
 * Admin authorization gate (Step 4, real implementation).
 *
 * Every admin page, server action and route handler MUST call this BEFORE
 * touching the service-role client. UI checks are UX only — this is the
 * security boundary (OWASP A01 / A07).
 *
 * Semantics:
 *  - anon            -> UnauthorizedError('unauthenticated')
 *  - customer        -> UnauthorizedError('forbidden')
 *  - admin           -> returns { id, email, role: 'admin' }
 *
 * Page components should catch UnauthorizedError and call `notFound()`
 * (leak no information about the admin surface). Server actions should catch
 * and return `{ ok: false, errorCode: 'unauthorized' }`.
 */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError('unauthenticated');
  if (user.role !== 'admin') throw new UnauthorizedError('forbidden');
  return user;
}