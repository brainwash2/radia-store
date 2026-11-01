import { notFound } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { PrintButton } from '@/components/admin/print-button';
import { requireAdminPage } from '@/lib/admin/guard';
import { getAdminOrder } from '@/lib/admin/orders';
import { formatDate, formatPhone } from '@/lib/admin/format';
import {
  DELIVERY_TYPE_LABELS,
  PAYMENT_METHOD_SLIP_LABELS,
  SLIP_LABELS,
  amountToCollect,
  slipPaymentWarning,
  type BilingualLabel,
} from '@/lib/admin/slip';
import { formatPrice } from '@/lib/format';

type Props = { params: Promise<{ locale: string; publicId: string }> };

/**
 * French label with its Arabic twin next to it.
 *
 * RTL FIX: a bare `<span dir="rtl">` sets direction but does not ISOLATE the
 * run — neighbouring neutral characters (spaces, "·", digits, parentheses)
 * can still get swept into the Arabic run by the Unicode bidi algorithm,
 * which is what was actually producing the "mixed" text. `<bdi>` isolates
 * it; `dir="rtl"` on top guarantees the direction even for content that
 * happens to start with a neutral character.
 */
function Bi({ label, className }: { label: BilingualLabel; className?: string }) {
  return (
    <span className={className}>
      <span>{label.fr}</span>{' '}
      <bdi lang="ar" dir="rtl" className="font-cairo text-[0.9em] opacity-80">
        {label.ar}
      </bdi>
    </span>
  );
}

function Field({ label, children }: { label: BilingualLabel; children: React.ReactNode }) {
  return (
    <div className="py-1">
      <p className="text-[10px] uppercase tracking-wider text-neutral-500">
        <Bi label={label} />
      </p>
      <p className="text-sm font-medium">{children}</p>
    </div>
  );
}

export default async function AdminOrderPrintPage({ params }: Props) {
  await requireAdminPage();

  const { publicId } = await params;
  const order = await getAdminOrder(publicId);
  if (!order) notFound();

  const payment = order.payment;
  const collect = amountToCollect(payment?.method ?? null, payment?.status ?? null, order.total);
  const warning = slipPaymentWarning(payment?.method ?? null, payment?.status ?? null);
  const delivery = DELIVERY_TYPE_LABELS[order.deliveryType];

  return (
    // RTL FIX (layout half): the slip is a fixed physical document — column
    // order, left/right margins — independent of the admin UI's locale. This
    // page's `pe-*`/`ms-*` logical classes resolve off THIS dir, not the
    // <html> root's, so an admin opening it from /ar/admin/... still gets the
    // correct physical layout instead of a mirrored, broken bordereau.
    <div className="mx-auto max-w-[148mm]" dir="ltr">
      {/* A5 portrait: half a sheet, fits in a parcel. */}
      <style>{'@page { size: A5 portrait; margin: 8mm; }'}</style>

      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <PrintButton label="Imprimer le bordereau" />
        <Link
          href={`/admin/orders/${order.publicId}`}
          className="inline-flex min-h-10 items-center rounded-md border border-border bg-card px-3 text-sm hover:bg-secondary"
        >
          Retour à la commande
        </Link>
      </div>

      <article className="space-y-4 border border-neutral-400 bg-white p-5 text-black print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-4 border-b border-neutral-400 pb-3">
          <div>
            <p className="font-serif text-2xl leading-none">RadiaStore</p>
            <p className="mt-1 text-xs text-neutral-600">
              <Bi label={SLIP_LABELS.title} />
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-neutral-500">
              <Bi label={SLIP_LABELS.reference} />
            </p>
            <p className="font-mono text-sm font-semibold">{order.publicId}</p>
            <p className="text-xs text-neutral-600">{formatDate(order.createdAt)}</p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-x-4 border-b border-neutral-300 pb-3">
          <Field label={SLIP_LABELS.customer}>{order.customerName}</Field>
          <Field label={SLIP_LABELS.phone}>{formatPhone(order.phone)}</Field>
          <Field label={SLIP_LABELS.wilaya}>
            {order.wilayaCode} · {order.wilayaNameFr}{' '}
            <bdi lang="ar" dir="rtl" className="font-cairo">
              {order.wilayaNameAr}
            </bdi>
          </Field>
          <Field label={SLIP_LABELS.commune}>{order.commune}</Field>
          <div className="col-span-2">
            <Field label={SLIP_LABELS.address}>{order.address}</Field>
          </div>
          <Field label={SLIP_LABELS.delivery}>
            <Bi label={delivery} />
          </Field>
          {order.carrier || order.trackingNumber ? (
            <Field label={order.carrier ? SLIP_LABELS.carrier : SLIP_LABELS.tracking}>
              {order.carrier ?? order.trackingNumber}
              {order.carrier && order.trackingNumber ? ` · ${order.trackingNumber}` : ''}
            </Field>
          ) : null}
          {order.note ? (
            <div className="col-span-2">
              <Field label={SLIP_LABELS.note}>{order.note}</Field>
            </div>
          ) : null}
        </section>

        <section>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-400 text-[10px] uppercase tracking-wider text-neutral-500">
                <th scope="col" className="py-1 pe-2"><Bi label={SLIP_LABELS.article} /></th>
                <th scope="col" className="py-1 pe-2"><Bi label={SLIP_LABELS.size} /></th>
                <th scope="col" className="py-1 pe-2"><Bi label={SLIP_LABELS.color} /></th>
                <th scope="col" className="py-1 pe-2 text-right"><Bi label={SLIP_LABELS.quantity} /></th>
                <th scope="col" className="py-1 text-right"><Bi label={SLIP_LABELS.lineTotal} /></th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-b border-neutral-200 align-top">
                  <td className="py-1.5 pe-2">
                    <p className="font-medium">{item.productNameFr}</p>
                    <bdi lang="ar" dir="rtl" className="block font-cairo text-[0.9em] text-neutral-600">
                      {item.productNameAr}
                    </bdi>
                  </td>
                  <td className="py-1.5 pe-2">{item.size}</td>
                  <td className="py-1.5 pe-2">
                    {item.colorNameFr}{' '}
                    <bdi lang="ar" dir="rtl" className="font-cairo text-neutral-600">
                      {item.colorNameAr}
                    </bdi>
                  </td>
                  <td className="py-1.5 pe-2 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatPrice(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ms-auto mt-3 w-3/4 space-y-0.5 text-xs tabular-nums">
            <div className="flex justify-between">
              <dt><Bi label={SLIP_LABELS.subtotal} /></dt>
              <dd>{formatPrice(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt><Bi label={SLIP_LABELS.shipping} /></dt>
              <dd>{formatPrice(order.shipping)}</dd>
            </div>
            <div className="flex justify-between border-t border-neutral-400 pt-1 text-sm font-semibold">
              <dt><Bi label={SLIP_LABELS.total} /></dt>
              <dd>{formatPrice(order.total)}</dd>
            </div>
          </dl>
        </section>

        <section className="border-2 border-black p-3 text-center">
          <p className="text-[10px] uppercase tracking-wider text-neutral-600">
            <Bi label={SLIP_LABELS.payment} />
            {payment ? <> · <Bi label={PAYMENT_METHOD_SLIP_LABELS[payment.method]} /></> : null}
          </p>
          {warning ? (
            <p className="mt-1 text-sm font-bold">
              <Bi label={SLIP_LABELS.notVerified} />
            </p>
          ) : collect > 0 ? (
            <>
              <p className="mt-1 text-xs">
                <Bi label={SLIP_LABELS.toCollect} />
              </p>
              <p className="text-3xl font-bold tabular-nums">{formatPrice(collect)}</p>
            </>
          ) : (
            <p className="mt-1 text-sm font-bold">
              <Bi label={SLIP_LABELS.alreadyPaid} />
            </p>
          )}
        </section>

        <footer className="pt-1 text-center text-xs text-neutral-600">
          <Bi label={SLIP_LABELS.thanks} />
        </footer>
      </article>
    </div>
  );
}
