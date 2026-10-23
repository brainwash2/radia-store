import { Link } from '@/i18n/routing';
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

/**
 * Plain GET form: filters live in the URL (shareable, back-button friendly, works
 * without JavaScript). The server parses them with `parseOrderFilters`.
 */
export function OrderFiltersForm({ filters }: { filters: OrderFilters }) {
  return (
    <form method="get" className="space-y-4 rounded-md border border-border bg-card p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field id="f-q" label="Recherche">
          <Input id="f-q" name="q" type="search" defaultValue={filters.q ?? ''} placeholder="N° commande, nom, téléphone" />
        </Field>

        <Field id="f-status" label="Statut">
          <select id="f-status" name="status" defaultValue={filters.status ?? ''} className={SELECT_CLASS}>
            <option value="">Tous les statuts</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS_FR[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="f-method" label="Moyen de paiement">
          <select id="f-method" name="method" defaultValue={filters.paymentMethod ?? ''} className={SELECT_CLASS}>
            <option value="">Tous</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS_FR[m]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="f-payment" label="Statut du paiement">
          <select id="f-payment" name="payment" defaultValue={filters.paymentStatus ?? ''} className={SELECT_CLASS}>
            <option value="">Tous</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PAYMENT_STATUS_LABELS_FR[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="f-from" label="Du">
          <Input id="f-from" name="from" type="date" defaultValue={filters.from ?? ''} />
        </Field>

        <Field id="f-to" label="Au (inclus)">
          <Input id="f-to" name="to" type="date" defaultValue={filters.to ?? ''} />
        </Field>

        <Field id="f-wilaya" label="Wilaya (n°)">
          <Input
            id="f-wilaya"
            name="wilaya"
            type="number"
            inputMode="numeric"
            min={1}
            max={99}
            defaultValue={filters.wilaya ?? ''}
            placeholder="16"
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="min-h-11">
          Filtrer
        </Button>
        {hasActiveFilters(filters) ? (
          <Link
            href="/admin/orders"
            className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            Réinitialiser
          </Link>
        ) : null}
        <p className="text-xs text-muted-foreground">Les dates sont en heure d’Alger.</p>
      </div>
    </form>
  );
}
