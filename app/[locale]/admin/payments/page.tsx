import { MessageCircle } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { PaymentReviewActions } from '@/components/admin/payment-review-actions';
import { ProofViewer } from '@/components/admin/proof-viewer';
import { OrderStatusBadge } from '@/components/admin/status-badge';
import { requireAdminPage } from '@/lib/admin/guard';
import { listProofQueue } from '@/lib/admin/orders';
import { formatDateTime, formatPhone, toInternationalPhone } from '@/lib/admin/format';
import type { ProofQueueItem } from '@/lib/admin/types';
import { formatPrice, generateWhatsAppUrl } from '@/lib/format';

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-serif text-xl">
        {title} <span className="text-base text-muted-foreground">({count})</span>
      </h2>
      {children}
    </section>
  );
}

function Customer({ item }: { item: ProofQueueItem }) {
  return (
    <div className="min-w-0">
      <Link href={`/admin/orders/${item.publicId}`} className="font-mono text-xs text-primary underline-offset-4 hover:underline">
        {item.publicId}
      </Link>
      <p className="truncate font-medium">{item.customerName}</p>
      <p className="text-sm text-muted-foreground">
        {formatPhone(item.phone)} · {item.wilayaName}
      </p>
    </div>
  );
}

export default async function AdminPaymentsPage() {
  await requireAdminPage();
  const queue = await listProofQueue();

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl">Paiements BaridiMob</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Vérifiez chaque reçu (montant, bénéficiaire, date) avant d’approuver. Les liens des justificatifs expirent après 5 minutes :
          rechargez la page si une image ne s’affiche plus.
        </p>
      </header>

      <Section title="À vérifier" count={queue.toVerify.length}>
        {queue.toVerify.length === 0 ? (
          <p className="rounded-md border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Aucun justificatif en attente de vérification.
          </p>
        ) : (
          <ul className="space-y-4">
            {queue.toVerify.map((item) => (
              <li key={item.paymentId} className="grid gap-4 rounded-md border border-border bg-card p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:p-6">
                <div className="space-y-3">
                  <Customer item={item} />
                  <p className="font-serif text-2xl">{formatPrice(item.amount)}</p>
                  <p className="text-xs text-muted-foreground">
                    Reçu envoyé le {formatDateTime(item.uploadedAt)} · commande <OrderStatusBadge status={item.orderStatus} />
                  </p>
                  {item.proofPath && item.proof?.url ? (
                    <PaymentReviewActions
                      paymentId={item.paymentId}
                      proofPath={item.proofPath}
                      amount={item.amount}
                      publicId={item.publicId}
                    />
                  ) : null}
                </div>
                <ProofViewer proof={item.proof} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="En attente de justificatif" count={queue.awaitingProof.length}>
        {queue.awaitingProof.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune commande n’attend de reçu.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border bg-card shadow-sm">
            {queue.awaitingProof.map((item) => (
              <li key={item.paymentId} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <Customer item={item} />
                <div className="flex items-center gap-3">
                  <span className="font-medium tabular-nums">{formatPrice(item.amount)}</span>
                  <a
                    href={generateWhatsAppUrl(
                      toInternationalPhone(item.phone),
                      `Bonjour ${item.customerName}, nous attendons le reçu BaridiMob de votre commande ${item.publicId} (${formatPrice(item.amount)}).`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-secondary"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Relancer
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Rejetés récemment" count={queue.rejected.length}>
        {queue.rejected.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun rejet récent.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border bg-card shadow-sm">
            {queue.rejected.map((item) => (
              <li key={item.paymentId} className="space-y-1 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Customer item={item} />
                  <span className="text-xs text-muted-foreground">
                    {item.reviewedAt ? `Rejeté le ${formatDateTime(item.reviewedAt)}` : 'Rejeté'}
                  </span>
                </div>
                {item.rejectReason ? <p className="text-sm">Motif : {item.rejectReason}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
