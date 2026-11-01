import { notFound } from 'next/navigation';
import { requireAccountPage } from '@/lib/auth/require-user';
import { getCustomerOrder } from '@/lib/customer/orders';
import { OrderTrackingTimeline } from '@/components/account/order-tracking-timeline';
import { ReorderButton } from '@/components/account/reorder-button';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/status-badge';
import { formatDateTime, formatPhone } from '@/lib/admin/format';
import { formatPrice } from '@/lib/format';
import { PAYMENT_METHOD_LABELS_FR } from '@/lib/orders/transitions';

type Props = { params: Promise<{ publicId: string }> };

export default async function AccountOrderDetailPage({ params }: Props) {
  await requireAccountPage('/account/orders');
  const { publicId } = await params;
  const order = await getCustomerOrder(publicId);
  if (!order) notFound();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl">Commande {order.publicId}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <OrderStatusBadge status={order.status} />
          <ReorderButton items={order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))} />
        </div>
      </header>

      <section className="rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
        <h2 className="mb-4 font-serif text-lg">Suivi</h2>
        <OrderTrackingTimeline status={order.status} shippedAt={order.shippedAt} deliveredAt={order.deliveredAt} />
        {order.carrier ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Transporteur : {order.carrier}{order.trackingNumber ? ` · N° de suivi : ${order.trackingNumber}` : ''}
          </p>
        ) : null}
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-md border border-border bg-card p-4 shadow-sm">
          <h2 className="mb-3 font-serif text-lg">Livraison</h2>
          <p className="text-sm">{order.customerName}</p>
          <p className="text-sm text-muted-foreground">{formatPhone(order.phone)}</p>
          <p className="mt-2 text-sm">{order.address}</p>
          <p className="text-sm text-muted-foreground">{order.commune}, {order.wilayaNameFr}</p>
          <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">
            {order.deliveryType === 'home' ? 'Livraison à domicile' : 'Retrait en point relais'}
          </p>
        </div>
        <div className="rounded-md border border-border bg-card p-4 shadow-sm">
          <h2 className="mb-3 font-serif text-lg">Paiement</h2>
          {order.payment ? (
            <>
              <p className="text-sm">{PAYMENT_METHOD_LABELS_FR[order.payment.method]}</p>
              <PaymentStatusBadge status={order.payment.status} className="mt-2" />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">—</p>
          )}
          <dl className="mt-4 space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Sous-total</dt><dd className="tabular-nums">{formatPrice(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Livraison</dt><dd className="tabular-nums">{formatPrice(order.shipping)}</dd></div>
            <div className="flex justify-between font-medium"><dt>Total</dt><dd className="tabular-nums">{formatPrice(order.total)}</dd></div>
          </dl>
        </div>
      </section>

      <section className="rounded-md border border-border bg-card p-4 shadow-sm md:p-6">
        <h2 className="mb-4 font-serif text-lg">Articles</h2>
        <ul className="divide-y divide-border">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <span className="block font-medium">{item.name}</span>
                <span className="block text-xs text-muted-foreground">{item.size} · {item.color} · × {item.quantity}</span>
              </span>
              <span className="tabular-nums">{formatPrice(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
