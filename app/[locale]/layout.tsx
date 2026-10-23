import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { StoreProvider } from '@/components/store-provider';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { WhatsAppFloat } from '@/components/whatsapp-float';
import { CartDrawer } from '@/components/cart-drawer';
import { Toaster } from '@/components/ui/sonner';
import { fontCairo } from '@/app/fonts';
import { getCurrentUser } from '@/lib/auth/session';

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as 'fr' | 'ar')) {
    notFound();
  }

  setRequestLocale(locale);

  const [messages, user] = await Promise.all([
    import(`@/messages/${locale}.json`).then((m) => m.default),
    getCurrentUser(),
  ]);

  const isRtl = locale === 'ar';

  return (
    <html
      lang={locale}
      dir={isRtl ? 'rtl' : 'ltr'}
      suppressHydrationWarning
      className={fontCairo.variable}
    >
      <body className={`${isRtl ? 'font-cairo' : 'font-sans'} antialiased`}>
        <NextIntlClientProvider messages={messages} locale={locale}>
          <StoreProvider user={user}>
            <div className="relative flex min-h-screen flex-col">
              {/* `contents` keeps the wrapper out of layout (the header stays sticky);
                  `print:hidden` removes the storefront chrome from printed admin slips. */}
              <div className="contents print:hidden">
                <SiteHeader />
              </div>
              <main className="flex-1">{children}</main>
              <div className="contents print:hidden">
                <SiteFooter />
              </div>
            </div>
            <div className="contents print:hidden">
              <CartDrawer />
              <WhatsAppFloat />
              <Toaster />
            </div>
          </StoreProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
