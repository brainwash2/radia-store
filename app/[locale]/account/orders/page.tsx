import { Link } from '@/i18n/routing';
import { requireAccountPage } from '@/lib/auth/require-user';
import { listCustomerOrders } from '@/lib/customer/orders';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/status-badge';
import { formatDateTime } from '@/lib/admin/format';
import { formatPrice } from '@/lib/format';

export default async function AccountOrdersPage() {
  await requireAccountPage('/account/orders');
  const orders = await listCustomerOrders();

  if (orders.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-3xl">Mes commandes</h1>
        <p className="rounded-md border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Aucune commande pour le moment. Si vous avez déjà commandé en tant qu’invité, vérifiez votre téléphone
          depuis l’aperçu du compte pour les retrouver ici.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl">Mes commandes</h1>
      <ul className="space-y-3">
        {orders.map((order) => (
          <li key={order.id}>
            <Link href={`/account/orders/${order.publicId}`} className="block rounded-md border border-border bg-card p-4 shadow-sm hover:border-primary/60">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-muted-foreground">{order.publicId}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {order.itemCount} article{order.itemCount > 1 ? 's' : ''} · {formatDateTime(order.createdAt)}
                  </p>
                </div>
                <OrderStatusBadge status={order.status} />
              </div>
              <div className="mt-3 flex items-center justify-between">
                {order.paymentMethod && order.paymentStatus ? <PaymentStatusBadge status={order.paymentStatus} /> : <span />}
                <p className="font-medium tabular-nums">{formatPrice(order.total)}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
