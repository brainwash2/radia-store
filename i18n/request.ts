import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  let requestedLocale: string | undefined;
  try {
    requestedLocale = await requestLocale;
  } catch {
    requestedLocale = undefined;
  }

  const locale = routing.locales.includes(requestedLocale as 'fr' | 'ar')
    ? requestedLocale
    : routing.defaultLocale;

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
