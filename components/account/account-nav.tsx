'use client';

import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: string; exact?: boolean };

const ITEMS: readonly NavItem[] = [
  { href: '/account', label: 'Aperçu', exact: true },
  { href: '/account/orders', label: 'Mes commandes' },
  { href: '/account/profile', label: 'Profil & adresse' },
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Mon compte" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex min-w-max gap-1 border-b border-border">
        {ITEMS.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  '-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium transition-colors',
                  active ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
