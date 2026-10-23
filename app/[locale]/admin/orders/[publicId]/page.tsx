import { notFound } from 'next/navigation';
import { MessageCircle, Phone, Printer } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { OrderStatusActions } from '@/components/admin/order-status-actions';
import { PaymentReviewActions } from '@/components/admin/payment-review-actions';
import { ProofViewer } from '@/components/admin/proof-viewer';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/status-badge';
import { requireAdminPage } from '@/lib/admin/guard';
import { getAdminOrder } from '@/lib/admin/orders';
import { formatDateTime, formatPhone, toInternationalPhone } from '@/lib/admin/format';
import type { AdminPayment } from '@/lib/admin/types';
import { formatPrice, generateWhatsAppUrl } from '@/lib/format';
import {
  PAYMENT_METHOD_LABELS_FR,
  STATUS_LABELS_FR,
  confirmationBlockedByPayment,
} from '@/lib/orders/transitions';

type Props = { params: Promise<{ locale: string; publicId: string }> };

function Card({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-md border border-border bg-card p-4 shadow-sm md:p-6 ${className ?? ''}`}>
      <h2 className="mb-4 font-serif text-xl">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-4">
      <dt className="w-40 shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{children}</dd>
    </div>
  );
}

function PaymentBlock({ payment, publicId }: { payment: AdminPayment; publicId: string }) {
  const awaitingReview = payment.method === 'manual_baridimob' && payment.status === 'awaiting_verification';

  return (
    <div className="space-y-4">
      <dl className="divide-y divide-border">
        <Row label="Moyen">{PAYMENT_METHOD_LABELS_FR[payment.method]}</Row>
        <Row label="Statut">
          <PaymentStatusBadge status={payment.status} />
        </Row>
        <Row label="Montant">{formatPrice(payment.amount)}</Row>
        {payment.externalRef ? <Row label="Référence">{payment.externalRef}</Row> : null}
        {payment.verifiedAt ? <Row label="Vérifié le">{formatDateTime(payment.verifiedAt)}</Row> : null}
        {payment.rejectReason ? <Row label="Motif du rejet">{payment.rejectReason}</Row> : null}
      </dl>

      {payment.method === 'manual_baridimob' ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Justificatif</h3>
          {payment.proofPath ? <ProofViewer proof={payment.proof} /> : (
            <p className="text-sm text-muted-foreground">
              En attente du justificatif : le client n’a pas encore envoyé son reçu BaridiMob.
            </p>
          )}
          {awaitingReview && payment.proofPath && payment.proof?.url ? (
            <PaymentReviewActions
              paymentId={payment.id}
              proofPath={payment.proofPath}
              amount={payment.amount}
              publicId={publicId}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default async function AdminOrderDetailPage({ params }: Props) {
  await requireAdminPage();

  const { publicId } = await params;
  const order = await getAdminOrder(publicId);
  if (!order) notFound();

  const payment = order.payment;
  const confirmBlocked = confirmationBlockedByPayment(payment?.method ?? null, payment?.status ?? null);
  const refundDue =
    (order.status === 'cancelled' || order.status === 'returned') && order.payments.some((p) => p.status === 'paid');
  const whatsappUrl = generateWhatsAppUrl(
    toInternationalPhone(order.phone),
    `Bonjour ${order.customerName}, concernant votre commande RadiaStore ${order.publicId} :`,
  );

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/orders" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Toutes les commandes
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl">{order.publicId}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Passée le {formatDateTime(order.createdAt)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.status} className="px-3 py-1 text-sm" />
            <Link
              href={`/admin/orders/${order.publicId}/print`}
              target="_blank"
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-secondary"
            >
              <Printer className="h-4 w-4" />
              Bordereau
            </Link>
          </div>
        </div>
      </div>

      {refundDue ? (
        <p role="alert" className="rounded-md border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          <strong>Remboursement à effectuer manuellement.</strong> Cette commande est {STATUS_LABELS_FR[order.status].toLowerCase()} mais
          le paiement avait déjà été encaissé. L’application ne rembourse pas automatiquement : remboursez le client puis notez-le
          dans votre suivi.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card title="Articles">
            {/* Narrow screens: stacked lines. */}
            <ul className="divide-y divide-border sm:hidden">
              {order.items.map((item) => (
                <li key={item.id} className="py-3 text-sm">
                  <p className="font-medium">{item.productNameFr}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.size} · {item.colorNameFr}
                  </p>
                  <p className="mt-1 flex justify-between tabular-nums">
                    <span>
                      {item.quantity} × {formatPrice(item.unitPrice)}
                    </span>
                    <span className="font-medium">{formatPrice(item.lineTotal)}</span>
                  </p>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                    <th scope="col" className="py-2 pe-3">Article</th>
                    <th scope="col" className="py-2 pe-3">Taille</th>
                    <th scope="col" className="py-2 pe-3">Couleur</th>
                    <th scope="col" className="py-2 pe-3 text-right">Qté</th>
                    <th scope="col" className="py-2 pe-3 text-right">Prix</th>
                    <th scope="col" className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id} className="border-b border-border last:border-0">
                      <td className="py-2 pe-3 font-medium">{item.productNameFr}</td>
                      <td className="py-2 pe-3">{item.size}</td>
                      <td className="py-2 pe-3">{item.colorNameFr}</td>
                      <td className="py-2 pe-3 text-right tabular-nums">{item.quantity}</td>
                      <td className="py-2 pe-3 text-right tabular-nums">{formatPrice(item.unitPrice)}</td>
                      <td className="py-2 text-right font-medium tabular-nums">{formatPrice(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="mt-4 space-y-1 border-t border-border pt-4 text-sm tabular-nums">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Sous-total</dt>
                <dd>{formatPrice(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Livraison</dt>
                <dd>{formatPrice(order.shipping)}</dd>
              </div>
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </Card>

          <Card title="Client et livraison">
            <dl className="divide-y divide-border">
              <Row label="Nom">{order.customerName}</Row>
              <Row label="Téléphone">
                <span className="inline-flex flex-wrap items-center gap-2">
                  <a href={`tel:+${toInternationalPhone(order.phone)}`} className="inline-flex min-h-9 items-center gap-1.5 text-primary underline-offset-4 hover:underline">
                    <Phone className="h-3.5 w-3.5" />
                    {formatPhone(order.phone)}
                  </a>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 text-primary underline-offset-4 hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                </span>
              </Row>
              <Row label="Wilaya">
                {order.wilayaCode} · {order.wilayaNameFr}
              </Row>
              <Row label="Commune">{order.commune}</Row>
              <Row label="Adresse">{order.address}</Row>
              <Row label="Mode de livraison">{order.deliveryType === 'home' ? 'À domicile' : 'Stop desk (bureau)'}</Row>
              {order.note ? <Row label="Note du client">{order.note}</Row> : null}
            </dl>
          </Card>

          <Card title="Historique">
            <ol className="space-y-4">
              {order.history.map((entry) => (
                <li key={entry.id} className="relative ps-6">
                  <span aria-hidden className="absolute start-0 top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                  <p className="text-sm font-medium">
                    {entry.fromStatus ? `${STATUS_LABELS_FR[entry.fromStatus]} → ` : ''}
                    {STATUS_LABELS_FR[entry.toStatus]}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(entry.createdAt)}
                    {entry.changedByLabel ? ` · ${entry.changedByLabel}` : ''}
                  </p>
                  {entry.note ? <p className="mt-0.5 text-sm text-muted-foreground">{entry.note}</p> : null}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Actions">
            <OrderStatusActions
              orderId={order.id}
              publicId={order.publicId}
              status={order.status}
              confirmBlocked={confirmBlocked}
            />
            {order.carrier || order.trackingNumber ? (
              <dl className="mt-4 divide-y divide-border border-t border-border pt-2">
                {order.carrier ? <Row label="Transporteur">{order.carrier}</Row> : null}
                {order.trackingNumber ? <Row label="N° de suivi">{order.trackingNumber}</Row> : null}
                {order.shippedAt ? <Row label="Expédiée le">{formatDateTime(order.shippedAt)}</Row> : null}
                {order.deliveredAt ? <Row label="Livrée le">{formatDateTime(order.deliveredAt)}</Row> : null}
              </dl>
            ) : null}
          </Card>

          <Card title="Paiement">
            {order.payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun paiement enregistré.</p>
            ) : (
              <div className="space-y-6">
                {order.payments.map((p, index) => (
                  <div key={p.id} className={index > 0 ? 'border-t border-border pt-6' : ''}>
                    {order.payments.length > 1 ? (
                      <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                        {index === 0 ? 'Paiement en cours' : 'Paiement précédent'}
                      </p>
                    ) : null}
                    <PaymentBlock payment={p} publicId={order.publicId} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
