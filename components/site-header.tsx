'use client';

import { Link, usePathname } from '@/i18n/routing';
import { useTranslations, useLocale } from 'next-intl';
import { Search, ShoppingBag, Menu, X, Globe, LogOut } from 'lucide-react';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCartStore } from '@/lib/cart-store';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Locale } from '@/lib/types';
import { useRouter } from '@/i18n/routing';
import { useAuthUser } from '@/components/auth/auth-provider';
import { logoutAction } from '@/lib/actions/auth';

export function SiteHeader() {
  const t = useTranslations('Nav');
  const tAuth = useTranslations('Auth');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mounted, setMounted] = useState(false);
  const totalItems = useCartStore((s) => s.getTotalItems());
  const openCart = useCartStore((s) => s.openCart);
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthUser();
  const isAdmin = user?.role === 'admin';

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { setMobileOpen(false); setSearchOpen(false); }, [pathname]);

  const categories = [
    { key: 'women', href: '/shop?category=women' },
    { key: 'men', href: '/shop?category=men' },
    { key: 'kids', href: '/shop?category=kids' },
    { key: 'accessories', href: '/shop?category=accessories' },
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 items-center justify-between gap-4 px-4 md:px-6 lg:px-8 max-w-7xl">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden"><Menu className="h-5 w-5" /></Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[300px] overflow-y-auto">
            <SheetHeader>
              <SheetTitle className="font-serif text-2xl text-primary">RadiaStore</SheetTitle>
            </SheetHeader>
            <nav className="mt-6 flex flex-col gap-1">
              <MobileNavLink href="/" label={t('home')} onClick={() => setMobileOpen(false)} />
              <MobileNavLink href="/shop" label={t('shop')} onClick={() => setMobileOpen(false)} />
              <div className="my-2 h-px bg-border" />
              {categories.map((cat) => (
                <MobileNavLink key={cat.key} href={cat.href} label={t(cat.key)} onClick={() => setMobileOpen(false)} />
              ))}
              <div className="my-2 h-px bg-border" />
              <MobileNavLink href="/about" label={t('about')} onClick={() => setMobileOpen(false)} />
              <MobileNavLink href="/contact" label={t('contact')} onClick={() => setMobileOpen(false)} />
              {isAdmin && (
                <MobileNavLink href="/admin" label={t('admin')} onClick={() => setMobileOpen(false)} />
              )}
              <div className="my-2 h-px bg-border" />
              {user ? (
                <>
                  <MobileNavLink href="/account" label={t('account')} onClick={() => setMobileOpen(false)} />
                  <form action={logoutAction}>
                  <button
                    type="submit"
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-md px-3 py-2 text-base font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    onClick={() => setMobileOpen(false)}
                  >
                    <LogOut className="h-4 w-4" />
                    {tAuth('signOut')}
                  </button>
                  </form>
                </>
              ) : (
                <>
                  <MobileNavLink href="/login" label={tAuth('loginCta')} onClick={() => setMobileOpen(false)} />
                  <MobileNavLink href="/register" label={tAuth('registerCta')} onClick={() => setMobileOpen(false)} />
                </>
              )}
            </nav>
          </SheetContent>
        </Sheet>

        <Link href="/" className="flex items-center gap-1">
          <span className="font-serif text-xl font-bold tracking-tight text-primary md:text-2xl">Radia</span>
          <span className="font-serif text-xl font-light tracking-tight text-foreground md:text-2xl">Store</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <Link href="/" className="text-sm font-medium text-foreground transition-colors hover:text-primary">{t('home')}</Link>
          <Link href="/shop" className="text-sm font-medium text-foreground transition-colors hover:text-primary">{t('shop')}</Link>
          {categories.map((cat) => (
            <Link key={cat.key} href={cat.href} className="text-sm font-medium text-foreground transition-colors hover:text-primary">{t(cat.key)}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-1 md:gap-2">
          <Button variant="ghost" size="icon" onClick={() => setSearchOpen(!searchOpen)} aria-label={t('search')} aria-expanded={searchOpen} aria-controls="site-header-search">
            <Search className="h-5 w-5" />
          </Button>
          <LanguageSwitcher />
          {mounted && user ? (
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm">
                <Link href="/account">{t('account')}</Link>
              </Button>
              <form action={logoutAction}>
              
              <Button type="submit" variant="ghost" size="sm" aria-label={tAuth('signOut')}>
                <LogOut className="h-4 w-4 me-1" />
                <span className="hidden lg:inline">{tAuth('signOut')}</span>
              </Button>
            </form>
            </div>
          ) : mounted ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link href="/login" className="text-sm font-medium text-foreground hover:text-primary">
                {tAuth('loginCta')}
              </Link>
              <Button asChild size="sm" variant="outline">
                <Link href="/register">{tAuth('registerCta')}</Link>
              </Button>
            </div>
          ) : null}
          {mounted && isAdmin && (
            <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex">
              <Link href="/admin">{t('admin')}</Link>
            </Button>
          )}
          
          <Button variant="ghost" size="icon" onClick={openCart} className="relative" aria-label={t('cart')}>
            <ShoppingBag className="h-5 w-5" />
            <AnimatePresence>
              {mounted && totalItems > 0 && (
                <motion.span 
                  key={totalItems}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="absolute -top-1 -end-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground"
                >
                  {totalItems}
                </motion.span>
              )}
            </AnimatePresence>
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {searchOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            id="site-header-search" className="overflow-hidden border-t border-border bg-background px-4 py-3 md:px-6 lg:px-8"
          >
            <form onSubmit={handleSearch} className="mx-auto flex max-w-2xl gap-2">
              <Input type="search" aria-label={t('searchPlaceholder')} placeholder={t('searchPlaceholder')} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} autoFocus className="flex-1" />
              <Button type="submit" size="default"><Search className="h-4 w-4" /></Button>
              <Button type="button" variant="ghost" size="icon" onClick={() => setSearchOpen(false)}><X className="h-4 w-4" /></Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function MobileNavLink({ href, label, onClick }: { href: string; label: string; onClick: () => void }) {
  return (
    <Link href={href} className="flex min-h-[44px] items-center rounded-md px-3 py-2 text-base font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground" onClick={onClick}>
      {label}
    </Link>
  );
}

function LanguageSwitcher() {
  const t = useTranslations('Nav');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const switchLocale = (newLocale: Locale) => {
    router.replace(pathname, { locale: newLocale });
  };

  if (!mounted) {
    return <Button variant="ghost" size="icon" aria-label={t('language')}><Globe className="h-5 w-5" /></Button>;
  }

  return (
    <div className="flex items-center rounded-md border border-border p-0.5">
      <button onClick={() => switchLocale('fr')} className={`px-2 py-1 text-xs font-semibold transition-colors ${locale === 'fr' ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>FR</button>
      <button onClick={() => switchLocale('ar')} className={`px-2 py-1 text-xs font-semibold transition-colors ${locale === 'ar' ? 'rounded bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>AR</button>
    </div>
  );
}
