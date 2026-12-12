"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartPreviewItem {
  id: string;
  title: string;
  variantLabel: string;
  colorHex: string;
  imageUrl?: string | null;
  itemType: "ready_made" | "custom_print";
  unitPricePaise: number;
  quantity: number;
}

interface CartStoreState {
  guestToken: string | null;
  items: CartPreviewItem[];
  setGuestToken: (token: string | null) => void;
  addPreviewItem: (item: CartPreviewItem) => void;
  updatePreviewQuantity: (id: string, quantity: number) => void;
  removePreviewItem: (id: string) => void;
  clearPreviewItems: () => void;
  clearCart: () => void;
}

export const useCartStore = create<CartStoreState>()(
  persist(
    (set) => ({
      guestToken: null,
      items: [],
      setGuestToken: (guestToken) => set({ guestToken }),
      addPreviewItem: (item) =>
        set((state) => {
          const existing = state.items.find((i) => i.id === item.id);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.id === item.id
                  ? { ...i, quantity: Math.min(50, i.quantity + item.quantity) }
                  : i
              ),
            };
          }
          return { items: [...state.items, item] };
        }),
      updatePreviewQuantity: (id, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.id !== id)
              : state.items.map((i) =>
                  i.id === id ? { ...i, quantity: Math.min(50, quantity) } : i
                ),
        })),
      removePreviewItem: (id) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== id),
        })),
      clearPreviewItems: () => set({ items: [] }),
      clearCart: () => set({ items: [], guestToken: null }),
    }),
    {
      name: "square-cart-ui",
    }
  )
);
