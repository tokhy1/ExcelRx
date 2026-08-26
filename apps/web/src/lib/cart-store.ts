"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useEffect, useState } from "react";

export interface CartItem {
  variantId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  unitPrice: number;
  quantity: number;
  isPrescriptionOnly: boolean;
  imageUrl?: string | null;
  maxStock?: number;
}

interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeItem: (variantId: string) => void;
  setQty: (variantId: string, quantity: number) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item, quantity = 1) => {
        const items = [...get().items];
        const existing = items.find((i) => i.variantId === item.variantId);
        if (existing) {
          const max = existing.maxStock ?? Infinity;
          existing.quantity = Math.max(1, Math.min(max, existing.quantity + quantity));
        } else {
          const max = item.maxStock ?? Infinity;
          items.push({ ...item, quantity: Math.max(1, Math.min(max, quantity)) });
        }
        set({ items });
      },
      removeItem: (variantId) =>
        set({ items: get().items.filter((i) => i.variantId !== variantId) }),
      setQty: (variantId, quantity) => {
        const items = get().items.map((i) => {
          if (i.variantId !== variantId) return i;
          const max = i.maxStock ?? Infinity;
          return { ...i, quantity: Math.max(1, Math.min(max, quantity)) };
        });
        set({ items });
      },
      clear: () => set({ items: [] }),
    }),
    {
      name: "excelrx-cart",
      storage: createJSONStorage(() => localStorage),
      // Avoid SSR/client hydration mismatch: never auto-read localStorage.
      // Components rehydrate manually in an effect (see useCartHydrated).
      skipHydration: true,
    },
  ),
);

/** Rehydrate the persisted cart on the client and report when ready. */
export function useCartHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    useCartStore.persist.rehydrate();
    setHydrated(true);
  }, []);
  return hydrated;
}

/** Total item count, safe for SSR (0 until mounted). */
export function useCartCount(): number {
  const hydrated = useCartHydrated();
  const items = useCartStore((s) => s.items);
  return hydrated ? items.reduce((n, i) => n + i.quantity, 0) : 0;
}
