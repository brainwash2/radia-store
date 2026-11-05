'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { OrderFilters } from '@/lib/admin/types';
import { hasActiveFilters } from '@/lib/admin/filters';
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS_FR,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS_FR,
  STATUS_LABELS_FR,
} from '@/lib/orders/transitions';

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm';

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

export function OrderFiltersForm({ filters }: { filters: OrderFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    // Reset to page 1 when filters change
    params.delete('page');
    
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  const handleClear = () => {
    startTransition(() => {
      router.push(pathname, { scroll: false });
    });
  };

  return (
    <div className="space-y-4 rounded-md border border-border bg-card p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field id="f-q" label="Recherche">
          <Input
            id="f-q"
            name="q"
            type="search"
            defaultValue={filters.q ?? ''}
            placeholder="N° commande, nom, téléphone"
            onBlur={(e) => updateFilter('q', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                updateFilter('q', e.currentTarget.value);
              }
            }}
          />
        </Field>

        <Field id="f-status" label="Statut">
          <select
            id="f-status"
            value={filters.status ?? ''}
            onChange={(e) => updateFilter('status', e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">Tous les statuts</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS_FR[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="f-method" label="Moyen de paiement">
          <select
            id="f-method"
            value={filters.paymentMethod ?? ''}
            onChange={(e) => updateFilter('method', e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">Tous</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS_FR[m]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="f-payment" label="Statut du paiement">
          <select
            id="f-payment"
            value={filters.paymentStatus ?? ''}
            onChange={(e) => updateFilter('payment', e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">Tous</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PAYMENT_STATUS_LABELS_FR[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="f-from" label="Du">
          <Input
            id="f-from"
            type="date"
            value={filters.from ?? ''}
            onChange={(e) => updateFilter('from', e.target.value)}
          />
        </Field>

        <Field id="f-to" label="Au (inclus)">
          <Input
            id="f-to"
            type="date"
            value={filters.to ?? ''}
            onChange={(e) => updateFilter('to', e.target.value)}
          />
        </Field>

        <Field id="f-wilaya" label="Wilaya (n°)">
          <Input
            id="f-wilaya"
            type="number"
            inputMode="numeric"
            min={1}
            max={99}
            defaultValue={filters.wilaya ?? ''}
            onBlur={(e) => updateFilter('wilaya', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                updateFilter('wilaya', e.currentTarget.value);
              }
            }}
            placeholder="16"
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {hasActiveFilters(filters) ? (
          <Button type="button" variant="outline" onClick={handleClear} disabled={isPending} className="min-h-11">
            Réinitialiser
          </Button>
        ) : null}
        <p className="text-xs text-muted-foreground ml-auto flex items-center gap-2">
          {isPending && <Loader2 className="h-3 w-3 animate-spin" />}
          Les dates sont en heure d’Alger.
        </p>
      </div>
    </div>
  );
}
