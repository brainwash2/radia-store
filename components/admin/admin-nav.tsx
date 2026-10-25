'use client';

import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: string; exact?: boolean };

const ITEMS: readonly NavItem[] = [
  { href: '/admin', label: 'Tableau de bord', exact: true },
  { href: '/admin/orders', label: 'Commandes' },
  { href: '/admin/payments', label: 'Paiements BaridiMob' },
  { href: '/admin/products', label: 'Produits' },
  { href: '/admin/shipping', label: 'Livraison' },
  { href: '/admin/users', label: 'Utilisateurs' },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Administration" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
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
