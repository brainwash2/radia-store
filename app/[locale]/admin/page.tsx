import { Link } from '@/i18n/routing';
import { MetricCard } from '@/components/admin/metric-card';
import { requireAdminPage } from '@/lib/admin/guard';
import { getDashboardMetrics } from '@/lib/admin/orders';
import { formatDate, formatDateTime } from '@/lib/admin/format';
import { formatPrice } from '@/lib/format';
import { ORDER_STATUSES, STATUS_LABELS_FR } from '@/lib/orders/transitions';
import type { DashboardMetrics } from '@/lib/admin/types';

export default async function AdminDashboardPage() {
  await requireAdminPage();
  
  let m: DashboardMetrics;
  try {
    m = await getDashboardMetrics();
  } catch (error) {
    console.error('[admin/dashboard] failed to load metrics:', error);
    return (
      <div className="space-y-6">
        <h1 className="font-serif text-3xl md:text-4xl">Tableau de bord</h1>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-6 text-destructive">
          <h2 className="font-serif text-xl font-semibold">Erreur de chargement</h2>
          <p className="mt-2 text-sm">Impossible de récupérer les métriques. Veuillez vérifier vos accès à la base de données ou réessayer plus tard.</p>
        </div>
      </div>
    );
  }

  const maxStatusCount = Math.max(1, ...ORDER_STATUSES.map((s) => m.ordersByStatus[s]));

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Tableau de bord</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Aujourd’hui : {formatDate(m.dayStart)} (heure d’Alger) · données de {formatDateTime(m.generatedAt)}
        </p>
      </header>

      <section aria-labelledby="todo-title" className="space-y-3">
        <h2 id="todo-title" className="font-serif text-xl">
          À traiter
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="À confirmer"
            value={String(m.pendingConfirmations)}
            hint="Nouvelles commandes"
            href="/admin/orders?status=new"
            tone="attention"
            emphasize={m.pendingConfirmations > 0}
          />
          <MetricCard
            label="Justificatifs à vérifier"
            value={String(m.proofsToVerify)}
            hint={m.awaitingProof > 0 ? `${m.awaitingProof} en attente d’envoi par le client` : 'BaridiMob'}
            href="/admin/payments"
            tone="attention"
            emphasize={m.proofsToVerify > 0}
          />
          <MetricCard
            label="À expédier"
            value={String(m.ordersByStatus.confirmed)}
            hint="Commandes confirmées"
            href="/admin/orders?status=confirmed"
          />
          <MetricCard
            label="Stock faible"
            value={String(m.lowStockCount)}
            hint={`${m.lowStockThreshold} unités ou moins`}
            href="/admin/products"
            tone="attention"
            emphasize={m.lowStockCount > 0}
          />
        </div>
      </section>

      <section aria-labelledby="today-title" className="space-y-3">
        <h2 id="today-title" className="font-serif text-xl">
          Aujourd’hui
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <MetricCard label="Commandes reçues" value={String(m.ordersToday)} />
          <MetricCard
            label="Chiffre d’affaires réservé"
            value={formatPrice(m.bookedToday)}
            hint="Commandes du jour, hors annulées"
          />
          <MetricCard
            label="Chiffre d’affaires réalisé"
            value={formatPrice(m.realizedToday)}
            hint="Commandes livrées aujourd’hui"
          />
        </div>
      </section>

      <section aria-labelledby="month-title" className="space-y-3">
        <h2 id="month-title" className="font-serif text-xl">
          30 derniers jours
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <MetricCard label="Commandes reçues" value={String(m.orders30d)} />
          <MetricCard label="Réservé" value={formatPrice(m.booked30d)} hint="Hors annulées" />
          <MetricCard label="Réalisé" value={formatPrice(m.realized30d)} hint="Commandes livrées" />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="status-title" className="rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
          <h2 id="status-title" className="mb-4 font-serif text-xl">
            Commandes par statut
          </h2>
          <ul className="space-y-2">
            {ORDER_STATUSES.map((status) => {
              const count = m.ordersByStatus[status];
              return (
                <li key={status}>
                  <Link
                    href={`/admin/orders?status=${status}`}
                    className="group block rounded-md p-1.5 hover:bg-secondary"
                  >
                    <div className="mb-1 flex items-baseline justify-between text-sm">
                      <span>{STATUS_LABELS_FR[status]}</span>
                      <span className="font-medium tabular-nums">{count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary group-hover:bg-background">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(count / maxStatusCount) * 100}%` }} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="stock-title" className="rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
          <h2 id="stock-title" className="mb-4 font-serif text-xl">
            Stock faible
          </h2>
          {m.lowStockItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune variante sous le seuil de {m.lowStockThreshold} unités.</p>
          ) : (
            <>
              <ul className="divide-y divide-border">
                {m.lowStockItems.map((item) => (
                  <li key={item.variantId} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.productName}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {item.size} · {item.color} · {item.sku}
                      </span>
                    </span>
                    <span
                      className={
                        item.stock === 0
                          ? 'shrink-0 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-900'
                          : 'shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900'
                      }
                    >
                      {item.stock === 0 ? 'Rupture' : `${item.stock} restant${item.stock > 1 ? 's' : ''}`}
                    </span>
                  </li>
                ))}
              </ul>
              {m.lowStockCount > m.lowStockItems.length ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  + {m.lowStockCount - m.lowStockItems.length} autres variantes sous le seuil.
                </p>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
