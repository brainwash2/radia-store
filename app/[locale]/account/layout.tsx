import type { Metadata } from 'next';
import { AccountNav } from '@/components/account/account-nav';
import { requireAccountPage } from '@/lib/auth/require-user';

export const metadata: Metadata = {
  title: 'Mon compte — RadiaStore',
  robots: { index: false, follow: false },
};

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireAccountPage('/account');

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <div className="mb-6 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">RadiaStore · Mon compte</p>
        <AccountNav />
      </div>
      {children}
    </div>
  );
}
