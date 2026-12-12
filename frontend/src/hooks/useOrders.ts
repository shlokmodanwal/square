"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "@/hooks/useAuth";
import { CART_QUERY_KEY } from "@/hooks/useCart";
import {
  cancelOrderApi,
  checkoutOrderApi,
  fetchMyOrdersApi,
  fetchOrderByNumberApi,
  trackOrderPublicApi,
  verifyRazorpayPaymentApi,
} from "@/lib/api/orders";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";
import type { CheckoutPayload, VerifyPaymentPayload } from "@/types/orders";

export function useMyOrders(page = 1) {
  const { isAuthenticated } = useAuthSession();
  return useQuery({
    queryKey: ["orders", page],
    queryFn: () => fetchMyOrdersApi(page),
    enabled: isAuthenticated,
  });
}

export function useOrderDetail(orderNumber: string) {
  const { isAuthenticated } = useAuthSession();
  return useQuery({
    queryKey: ["order", orderNumber],
    queryFn: () => fetchOrderByNumberApi(orderNumber),
    enabled: isAuthenticated && Boolean(orderNumber),
  });
}

export function useCheckoutOrder() {
  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CheckoutPayload;
      idempotencyKey: string;
    }) =>
      checkoutOrderApi(
        payload,
        idempotencyKey,
        useCartStore.getState().guestToken
      ),
  });
}

export function useVerifyRazorpayPayment() {
  const queryClient = useQueryClient();
  const clearCart = useCartStore((s) => s.clearCart);
  return useMutation({
    mutationFn: (payload: VerifyPaymentPayload) =>
      verifyRazorpayPaymentApi(payload),
    onSuccess: () => {
      clearCart();
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useTrackOrder() {
  return useMutation({
    mutationFn: trackOrderPublicApi,
  });
}

export function useCancelOrder() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: cancelOrderApi,
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({
        queryKey: ["order", order.order_number],
      });
      addToast({ title: `Order ${order.order_number} cancelled` });
    },
    onError: (err: Error) => {
      addToast({
        title: "Could not cancel order",
        description: err.message,
        tone: "error",
      });
    },
  });
}
