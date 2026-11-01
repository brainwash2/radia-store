'use client';

import { useTransition } from 'react';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useCartStore } from '@/lib/cart-store';

type ReorderItem = { variantId: string; quantity: number };

type Props = {
  items: ReorderItem[];
  variant?: 'default' | 'outline' | 'secondary';
  size?: 'default' | 'sm' | 'lg';
  className?: string;
};

/**
 * Pure client-side cart repopulation — no server round trip. The cart has
 * always been unvalidated client state (`{variantId, quantity}`, see
 * Ground Zero Invariant #1); price/stock are re-checked at checkout by the
 * atomic `create_order_atomic` RPC, exactly as for a normal add-to-cart. A
 * sold-out or discontinued variant is caught there, same as today.
 */
export function ReorderButton({ items, variant = 'outline', size = 'sm', className }: Props) {
  const { addLine, openCart } = useCartStore();
  const [isPending, startTransition] = useTransition();

  const handleReorder = () => {
    if (items.length === 0) {
      toast.error('Aucun article à ajouter.');
      return;
    }
    startTransition(() => {
      for (const item of items) addLine(item.variantId, item.quantity);
      toast.success(`${items.length} article${items.length > 1 ? 's' : ''} ajouté${items.length > 1 ? 's' : ''} au panier.`);
      openCart();
    });
  };

  return (
    <Button type="button" variant={variant} size={size} className={className} onClick={handleReorder} disabled={isPending || items.length === 0}>
      <RefreshCw className="me-2 h-4 w-4" />
      Racheter
    </Button>
  );
}
