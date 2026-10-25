import 'server-only';
import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { getCurrentUser, type CurrentUser } from '@/lib/auth/session';

export class UnauthorizedError extends Error {
  constructor(public readonly reason: 'unauthenticated' | 'forbidden') {
    super(reason);
    this.name = 'UnauthorizedError';
  }
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError('unauthenticated');
  return user;
}

export async function requireAccountPage(nextPath: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user) return user;
  const locale = await getLocale();
  redirect(`/${locale}/login?next=${encodeURIComponent(nextPath)}`);
}
