import { Link } from '@/i18n/routing';
import { requireAccountPage } from '@/lib/auth/require-user';
import { listCustomerOrders } from '@/lib/customer/orders';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { OtpClaimCard } from '@/components/account/otp-claim-card';
import { ReorderButton } from '@/components/account/reorder-button';
import { OrderStatusBadge } from '@/components/admin/status-badge';
import { formatDateTime } from '@/lib/admin/format';
import { formatPrice } from '@/lib/format';

export default async function AccountOverviewPage() {
  const user = await requireAccountPage('/account');
  const supabase = await createSupabaseServerClient();
  const [{ data: profile }, orders] = await Promise.all([
    supabase.from('profiles').select('full_name, email, phone, phone_verified_at').eq('id', user.id).maybeSingle(),
    listCustomerOrders(),
  ]);

  const totalSpent = orders.filter((o) => o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
  const lastOrder = orders[0] ?? null;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Bonjour {profile?.full_name || user.email}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-md border border-border bg-card p-4 shadow-sm">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Commandes</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{orders.length}</p>
          <Link href="/account/orders" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">Voir l’historique →</Link>
        </div>
        <div className="rounded-md border border-border bg-card p-4 shadow-sm">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Total dépensé</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{formatPrice(totalSpent)}</p>
          <p className="mt-2 text-xs text-muted-foreground">Hors commandes annulées</p>
        </div>
      </div>

      {lastOrder ? (
        <section className="rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-serif text-lg">Dernière commande</h2>
            <OrderStatusBadge status={lastOrder.status} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link href={`/account/orders/${lastOrder.publicId}`} className="font-mono text-sm text-primary hover:underline">
                {lastOrder.publicId}
              </Link>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {lastOrder.itemCount} article{lastOrder.itemCount > 1 ? 's' : ''} · {formatDateTime(lastOrder.createdAt)} · {formatPrice(lastOrder.total)}
              </p>
            </div>
            <ReorderButton items={lastOrder.items} />
          </div>
        </section>
      ) : null}

      {!profile?.phone_verified_at ? (
        <OtpClaimCard initialPhone={profile?.phone ?? ''} />
      ) : (
        <div className="rounded-md border border-border bg-card p-4 shadow-sm">
          <p className="text-sm">Téléphone vérifié : <span className="font-medium">{profile.phone}</span></p>
        </div>
      )}
    </div>
  );
}
