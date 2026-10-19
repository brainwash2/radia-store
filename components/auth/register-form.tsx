'use client';

import { useActionState, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, Link } from '@/i18n/routing';
import { registerAction, type AuthState } from '@/lib/actions/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const INITIAL: AuthState = { ok: false, errorCode: null };

type Props = { next?: string };

export function RegisterForm({ next }: Props) {
  const t = useTranslations('Auth');
  const router = useRouter();
  const [state, formAction, pending] = useActionState(registerAction, INITIAL);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const passwordsMatch = password === '' || password === confirmPassword;

  useEffect(() => {
    if (state.ok && state.redirectTo) {
      router.replace(state.redirectTo);
    }
  }, [state, router]);

  return (
    <div className="rounded-md bg-card p-6 shadow-sm md:p-8">
      <h1 className="font-serif text-3xl">{t('registerTitle')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('registerSubtitle')}</p>

      <form action={formAction} className="mt-6 space-y-5">
        {next ? <input type="hidden" name="next" value={next} /> : null}

        <label className="block space-y-2">
          <span className="text-sm font-medium">{t('fullName')}</span>
          <Input name="fullName" type="text" required autoComplete="name" maxLength={120} />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">{t('email')}</span>
          <Input name="email" type="email" required autoComplete="email" dir="ltr" />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">{t('password')}</span>
          <Input
            name="password"
            type="password"
            required
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <span className="text-xs text-muted-foreground">{t('passwordHint')}</span>
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">{t('confirmPassword')}</span>
          <Input
            type="password"
            required
            autoComplete="new-password"
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            aria-invalid={!passwordsMatch}
          />
          {!passwordsMatch && (
            <span className="text-xs text-destructive">{t('passwordMismatch')}</span>
          )}
        </label>

        {!state.ok && state.errorCode && (
          <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {t(`errors.${state.errorCode}`)}
          </p>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={pending || !passwordsMatch}>
          {pending ? t('signingUp') : t('signUp')}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t('hasAccount')}{' '}
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t('loginCta')}
        </Link>
      </p>
    </div>
  );
}