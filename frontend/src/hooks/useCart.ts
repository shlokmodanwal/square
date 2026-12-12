"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addCartItem,
  applyCartDiscount,
  fetchCart,
  removeCartItem,
  updateCartItem,
} from "@/lib/api/cart";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";
import type { Cart } from "@/types/catalogue";

export const CART_QUERY_KEY = ["cart"] as const;

export function useCart() {
  const guestToken = useCartStore((s) => s.guestToken);

  return useQuery({
    queryKey: [...CART_QUERY_KEY, guestToken ?? "anon"],
    queryFn: () => fetchCart(guestToken),
    retry: false,
  });
}

export function useAddToCart() {
  const queryClient = useQueryClient();
  const guestToken = useCartStore((s) => s.guestToken);
  const setGuestToken = useCartStore((s) => s.setGuestToken);
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);
  const addToast = useUiStore((s) => s.addToast);

  return useMutation({
    mutationFn: (payload: {
      variant_id: string;
      quantity?: number;
      item_type?: "ready_made" | "custom_print";
      custom_design_id?: string | null;
    }) => addCartItem(payload, guestToken),
    onSuccess: (cart: Cart) => {
      if (cart.guest_token && cart.guest_token !== guestToken) {
        setGuestToken(cart.guest_token);
      }
      queryClient.setQueryData(
        [...CART_QUERY_KEY, cart.guest_token ?? guestToken ?? "anon"],
        cart
      );
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      addToast({
        title: "Added to Bag",
        description: `${cart.item_count} item${cart.item_count === 1 ? "" : "s"} in your bag`,
        tone: "accent",
      });
      setCartDrawerOpen(true);
    },
    onError: (err: Error) => {
      addToast({
        title: "Could not add item",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useUpdateCartItem() {
  const queryClient = useQueryClient();
  const guestToken = useCartStore((s) => s.guestToken);
  const addToast = useUiStore((s) => s.addToast);

  return useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      updateCartItem(itemId, quantity, guestToken),
    onSuccess: (cart: Cart) => {
      queryClient.setQueryData(
        [...CART_QUERY_KEY, cart.guest_token ?? guestToken ?? "anon"],
        cart
      );
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
    onError: (err: Error) => {
      addToast({
        title: "Quantity update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useRemoveCartItem() {
  const queryClient = useQueryClient();
  const guestToken = useCartStore((s) => s.guestToken);

  return useMutation({
    mutationFn: (itemId: string) => removeCartItem(itemId, guestToken),
    onSuccess: (cart: Cart) => {
      queryClient.setQueryData(
        [...CART_QUERY_KEY, cart.guest_token ?? guestToken ?? "anon"],
        cart
      );
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
}

export function useApplyDiscount() {
  const guestToken = useCartStore((s) => s.guestToken);
  return useMutation({
    mutationFn: (code: string) => applyCartDiscount(code, guestToken),
  });
}
