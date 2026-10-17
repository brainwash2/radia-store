'use client';

import { Link } from '@/i18n/routing';
import { useTranslations } from 'next-intl';

export default function NotFound() {
  const t = useTranslations('NotFound');
  return <div className="mx-auto flex min-h-[55vh] max-w-xl flex-col items-center justify-center px-4 text-center"><p className="text-7xl font-serif text-primary">404</p><h1 className="mt-4 font-serif text-3xl">{t('title')}</h1><p className="mt-3 text-muted-foreground">{t('description')}</p><Link href="/" className="mt-8 rounded-sm bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">{t('backHome')}</Link></div>;
}
