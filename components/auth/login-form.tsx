'use client';

import { useActionState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, Link } from '@/i18n/routing';
import { loginAction, type AuthState } from '@/lib/actions/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const INITIAL: AuthState = { ok: false, errorCode: null };

type Props = {
  next?: string;
  showConfirmHint?: boolean;
};

export function LoginForm({ next, showConfirmHint }: Props) {
  const t = useTranslations('Auth');
  const router = useRouter();
  const [state, formAction, pending] = useActionState(loginAction, INITIAL);

  useEffect(() => {
    if (state.ok && state.redirectTo) {
      router.replace(state.redirectTo);
    }
  }, [state, router]);

  return (
    <div className="rounded-md bg-card p-6 shadow-sm md:p-8">
      <h1 className="font-serif text-3xl">{t('loginTitle')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('loginSubtitle')}</p>

      {showConfirmHint && (
        <p className="mt-5 rounded-md bg-secondary p-3 text-sm text-foreground">
          {t('checkEmailHint')}
        </p>
      )}

      <form action={formAction} className="mt-6 space-y-5">
        {next ? <input type="hidden" name="next" value={next} /> : null}

        <label className="block space-y-2">
          <span className="text-sm font-medium">{t('email')}</span>
          <Input name="email" type="email" required autoComplete="email" dir="ltr" />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">{t('password')}</span>
          <Input name="password" type="password" required autoComplete="current-password" />
        </label>

        {!state.ok && state.errorCode && (
          <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {t(`errors.${state.errorCode}`)}
          </p>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={pending}>
          {pending ? t('signingIn') : t('signIn')}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t('noAccount')}{' '}
        <Link href="/register" className="font-medium text-primary hover:underline">
          {t('registerCta')}
        </Link>
      </p>
    </div>
  );
}