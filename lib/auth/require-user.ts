import 'server-only';

import { getCurrentUser, type CurrentUser } from '@/lib/auth/session';

export class UnauthorizedError extends Error {
  constructor(public readonly reason: 'unauthenticated' | 'forbidden') {
    super(reason);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Require any authenticated user. Throws `UnauthorizedError('unauthenticated')`
 * for anon. Server actions must catch and map to `{ ok: false, errorCode }`.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError('unauthenticated');
  return user;
}