'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { approvePaymentAction, rejectPaymentAction } from '@/lib/actions/admin-orders';
import { formatPrice } from '@/lib/format';

type Props = {
  paymentId: string;
  /** The proof the admin is looking at; the database refuses if the customer replaced it meanwhile. */
  proofPath: string;
  amount: number;
  publicId: string;
};

const REASON_PRESETS: readonly string[] = [
  'Capture illisible, merci de renvoyer le reçu',
  'Montant incorrect',
  'Bénéficiaire incorrect',
  'Justificatif en double',
];

type Mode = 'approve' | 'reject' | null;

export function PaymentReviewActions({ paymentId, proofPath, amount, publicId }: Props) {
  const [mode, setMode] = useState<Mode>(null);
  const [reason, setReason] = useState('');
  const [pending, startTransition] = useTransition();

  const close = () => {
    if (pending) return;
    setMode(null);
    setReason('');
  };

  const approve = () => {
    startTransition(async () => {
      const result = await approvePaymentAction({ paymentId, proofPath });
      if (result.ok) {
        toast.success(
          result.data.orderStatus === 'confirmed'
            ? `Paiement approuvé : la commande ${publicId} est confirmée.`
            : 'Paiement approuvé.',
        );
        setMode(null);
      } else {
        toast.error(result.message);
      }
    });
  };

  const reject = () => {
    startTransition(async () => {
      const result = await rejectPaymentAction({ paymentId, proofPath, reason });
      if (result.ok) {
        toast.success('Paiement rejeté. Le client peut renvoyer un justificatif.');
        setMode(null);
        setReason('');
      } else {
        toast.error(result.message);
      }
    });
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11 flex-1 sm:flex-none" onClick={() => setMode('approve')}>
          <Check className="me-2 h-4 w-4" />
          Approuver
        </Button>
        <Button type="button" variant="outline" className="min-h-11 flex-1 sm:flex-none" onClick={() => setMode('reject')}>
          <X className="me-2 h-4 w-4" />
          Rejeter
        </Button>
      </div>

      <Dialog open={mode === 'approve'} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approuver ce paiement ?</DialogTitle>
            <DialogDescription>
              Vérifiez que {formatPrice(amount)} figure bien sur le justificatif, au nom du bon bénéficiaire.
              La commande {publicId} sera confirmée automatiquement.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={close} disabled={pending}>
              Annuler
            </Button>
            <Button type="button" onClick={approve} disabled={pending}>
              {pending ? 'Validation…' : `Approuver ${formatPrice(amount)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mode === 'reject'} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeter le justificatif</DialogTitle>
            <DialogDescription>
              Le motif est conservé dans l’historique. La commande reste en attente : le client peut renvoyer un reçu.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-2">
            {REASON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs hover:bg-secondary"
              >
                {preset}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor={`reject-reason-${paymentId}`} className="mb-1 block text-sm font-medium">
              Motif du rejet
            </label>
            <textarea
              id={`reject-reason-${paymentId}`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              rows={3}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
              placeholder="Ex. : le montant ne correspond pas"
            />
            <p className="mt-1 text-xs text-muted-foreground">3 caractères minimum, 300 maximum.</p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={close} disabled={pending}>
              Annuler
            </Button>
            <Button type="button" onClick={reject} disabled={pending || reason.trim().length < 3}>
              {pending ? 'Envoi…' : 'Rejeter le paiement'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
