'use client';

import { Link } from '@/i18n/routing';
import { useTranslations } from 'next-intl';
import { MessageCircle, Truck, RotateCcw, BadgeDollarSign } from 'lucide-react';
import { generateWhatsAppUrl } from '@/lib/format';

export function SiteFooter() {
  const t = useTranslations('Footer');
  const tNav = useTranslations('Nav');

  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-card/50">
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-3">
            <Link href="/" className="inline-block">
              <span className="font-serif text-2xl font-bold text-primary">Radia</span>
              <span className="font-serif text-2xl font-light text-foreground">Store</span>
            </Link>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">
              {t('about')}
            </p>
            <div className="flex gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-3 py-1.5 text-xs font-medium">
                <BadgeDollarSign className="h-3.5 w-3.5 text-primary" />
                {t('codBadge')}
              </span>
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="font-serif text-lg font-semibold mb-4">{t('quickLinks')}</h3>
            <ul className="space-y-2">
              <li><FooterLink href="/">{tNav('home')}</FooterLink></li>
              <li><FooterLink href="/shop">{tNav('shop')}</FooterLink></li>
              <li><FooterLink href="/about">{tNav('about')}</FooterLink></li>
              <li><FooterLink href="/contact">{tNav('contact')}</FooterLink></li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="font-serif text-lg font-semibold mb-4">{t('categories')}</h3>
            <ul className="space-y-2">
              <li><FooterLink href="/shop?category=women">{tNav('women')}</FooterLink></li>
              <li><FooterLink href="/shop?category=men">{tNav('men')}</FooterLink></li>
              <li><FooterLink href="/shop?category=kids">{tNav('kids')}</FooterLink></li>
              <li><FooterLink href="/shop?category=accessories">{tNav('accessories')}</FooterLink></li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="font-serif text-lg font-semibold mb-4">{t('support')}</h3>
            <ul className="space-y-2 mb-4">
              <li><FooterLink href="/contact">{t('shipping')}</FooterLink></li>
              <li><FooterLink href="/contact">{t('returns')}</FooterLink></li>
              <li><FooterLink href="/contact">{t('faq')}</FooterLink></li>
            </ul>
            <a
              href={generateWhatsAppUrl('213555000000', 'Hello RadiaStore')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-[#25D366] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4" fill="white" />
              WhatsApp
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            © {year} RadiaStore. {t('rights')}
          </p>
          <div className="flex items-center gap-4 text-muted-foreground">
            <Truck className="h-4 w-4" />
            <RotateCcw className="h-4 w-4" />
            <BadgeDollarSign className="h-4 w-4" />
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href as any}
      className="text-sm text-muted-foreground transition-colors hover:text-primary"
    >
      {children}
    </Link>
  );
}
