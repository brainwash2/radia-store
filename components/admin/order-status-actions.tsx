'use client';

import { useState, useTransition } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { transitionOrderAction } from '@/lib/actions/admin-orders';
import type { OrderStatus } from '@/lib/types';
import {
  ACTION_LABELS_FR,
  STATUS_LABELS_FR,
  nextStatuses,
  transitionRestocks,
} from '@/lib/orders/transitions';
import { cn } from '@/lib/utils';

type Props = {
  orderId: string;
  publicId: string;
  status: OrderStatus;
  confirmBlocked: boolean;
};

const CARRIER_SUGGESTIONS: readonly string[] = ['Yalidine', 'ZR Express', 'Maystro Delivery'];
const NEEDS_CONFIRMATION: ReadonlySet<OrderStatus> = new Set<OrderStatus>(['delivered', 'returned', 'cancelled']);
const DESTRUCTIVE: ReadonlySet<OrderStatus> = new Set<OrderStatus>(['returned', 'cancelled']);

export function OrderStatusActions({ orderId, publicId, status, confirmBlocked }: Props) {
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const [note, setNote] = useState('');
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [pending, startTransition] = useTransition();
  const queryClient = useQueryClient();

  const options = nextStatuses(status);

  const reset = () => {
    setTarget(null);
    setNote('');
    setCarrier('');
    setTracking('');
  };

  const submit = (to: OrderStatus) => {
    startTransition(async () => {
      const result = await transitionOrderAction({
        orderId,
        expectedFrom: status,
        to,
        note,
        carrier,
        trackingNumber: tracking,
      });
      if (result.ok) {
        toast.success(`Commande ${publicId} : ${STATUS_LABELS_FR[to].toLowerCase()}.`);
        
        // Invalidate TanStack Query caches so the dashboard updates instantly
        queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
        queryClient.invalidateQueries({ queryKey: ['admin-orders'] });

        if (result.data.refundRequired) {
          toast.warning('Cette commande était déjà payée : pensez à rembourser le client (étape manuelle).', {
            duration: 12000,
          });
        }
        reset();
      } else {
        toast.error(result.message);
      }
    });
  };

  const onClick = (to: OrderStatus) => {
    if (to === 'shipped' || NEEDS_CONFIRMATION.has(to)) {
      setTarget(to);
      return;
    }
    submit(to);
  };

  if (options.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Statut final : « {STATUS_LABELS_FR[status]} ». Aucune autre action n’est possible sur cette commande.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {options.map((to) => {
          const blocked = to === 'confirmed' && confirmBlocked;
          return (
            <Button
              key={to}
              type="button"
              variant={DESTRUCTIVE.has(to) ? 'outline' : 'default'}
              className={cn('min-h-11', DESTRUCTIVE.has(to) && 'text-destructive')}
              disabled={pending || blocked}
              onClick={() => onClick(to)}
            >
              {ACTION_LABELS_FR[to]}
            </Button>
          );
        })}
      </div>
      {confirmBlocked && options.includes('confirmed') ? (
        <p className="text-xs text-muted-foreground">
          Paiement non vérifié : la confirmation sera possible une fois le justificatif approuvé (ou le paiement reçu).
        </p>
      ) : null}

      <Dialog open={target === 'shipped'} onOpenChange={(open) => !open && !pending && reset()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marquer comme expédiée</DialogTitle>
            <DialogDescription>
              Le transporteur et le numéro de suivi sont facultatifs mais apparaissent sur le bordereau.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label htmlFor="ship-carrier" className="mb-1 block text-sm font-medium">
                Transporteur
              </label>
              <Input
                id="ship-carrier"
                list="carrier-suggestions"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                maxLength={80}
                placeholder="Yalidine, ZR Express, Maystro…"
              />
              <datalist id="carrier-suggestions">
                {CARRIER_SUGGESTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="ship-tracking" className="mb-1 block text-sm font-medium">
                Numéro de suivi
              </label>
              <Input
                id="ship-tracking"
                value={tracking}
                onChange={(e) => setTracking(e.target.value)}
                maxLength={80}
                placeholder="YAL-123456"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={reset} disabled={pending}>
              Annuler
            </Button>
            <Button type="button" onClick={() => submit('shipped')} disabled={pending}>
              {pending ? 'Enregistrement…' : 'Confirmer l’expédition'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={target !== null && target !== 'shipped'}
        onOpenChange={(open) => !open && !pending && reset()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{target ? ACTION_LABELS_FR[target] : ''} ?</DialogTitle>
            <DialogDescription>
              {target && transitionRestocks(target)
                ? 'Les articles de cette commande seront remis en stock. Cette action est définitive.'
                : 'Cette action est définitive : la commande passera au statut final.'}
            </DialogDescription>
          </DialogHeader>
          <div>
            <label htmlFor="transition-note" className="mb-1 block text-sm font-medium">
              Note (facultative)
            </label>
            <textarea
              id="transition-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={2}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
              placeholder="Ex. : client injoignable"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={reset} disabled={pending}>
              Retour
            </Button>
            <Button
              type="button"
              variant={target !== null && DESTRUCTIVE.has(target) ? 'destructive' : 'default'}
              onClick={() => target && submit(target)}
              disabled={pending}
            >
              {pending ? 'Enregistrement…' : 'Confirmer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
