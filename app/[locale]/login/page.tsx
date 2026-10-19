import { setRequestLocale } from 'next-intl/server';
import { LoginForm } from '@/components/auth/login-form';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; confirm?: string }>;
};

export default async function LoginRoute({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;

  return (
    <div className="mx-auto max-w-md px-4 py-16 md:py-24">
      <LoginForm next={sp.next} showConfirmHint={sp.confirm === '1'} />
    </div>
  );
}