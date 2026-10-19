"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = { variantId: string; quantity: number };
interface CartState {
  lines: CartLine[];
  isOpen: boolean;
  addLine: (variantId: string, quantity: number) => void;
  removeLine: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clear: () => void;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  getTotalItems: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      isOpen: false,
      addLine: (variantId, quantity) => {
        const existing = get().lines.find((l) => l.variantId === variantId);
        if (existing) {
          set((s) => ({
            lines: s.lines.map((l) => l.variantId === variantId ? { ...l, quantity: l.quantity + quantity } : l),
            isOpen: true,
          }));
        } else set((s) => ({ lines: [...s.lines, { variantId, quantity }], isOpen: true }));
      },
      removeLine: (variantId) => set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
      updateQuantity: (variantId, quantity) => {
        if (quantity <= 0) return get().removeLine(variantId);
        set((s) => ({ lines: s.lines.map((l) => l.variantId === variantId ? { ...l, quantity } : l) }));
      },
      clear: () => set({ lines: [] }),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      toggleCart: () => set((s) => ({ isOpen: !s.isOpen })),
      getTotalItems: () => get().lines.reduce((a, l) => a + l.quantity, 0),
    }),
    { name: "radiastore-cart-v2", partialize: (s) => ({ lines: s.lines }) }
  )
);
