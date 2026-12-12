"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "@/hooks/useAuth";
import {
  acceptBulkQuoteApi,
  createBulkOrderApi,
  createCustomDesignApi,
  estimateBulkOrderApi,
  fetchCustomBlanksApi,
  fetchMyBulkOrdersApi,
  fetchMyCustomDesignsApi,
  quoteCustomDesignApi,
  submitCustomDesignApi,
} from "@/lib/api/custom";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

export function useCustomBlanks() {
  return useQuery({
    queryKey: ["custom-blanks"],
    queryFn: fetchCustomBlanksApi,
    staleTime: 2 * 60_000,
  });
}

export function useCustomDesignQuote() {
  return useMutation({
    mutationFn: quoteCustomDesignApi,
  });
}

export function useCreateCustomDesign() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: (payload: Parameters<typeof createCustomDesignApi>[0]) =>
      createCustomDesignApi(payload, useCartStore.getState().guestToken),
    onSuccess: (design) => {
      const store = useCartStore.getState();
      if (design.session_token && !store.guestToken) {
        store.setGuestToken(design.session_token);
      }
      queryClient.invalidateQueries({ queryKey: ["my-custom-designs"] });
    },
    onError: (err: Error) => {
      addToast({
        title: "Could not save design",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useSubmitCustomDesign() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: (designId: string) =>
      submitCustomDesignApi(designId, useCartStore.getState().guestToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-custom-designs"] });
      addToast({
        title: "Submitted for Designer QA",
        description: "Our print team will review DPI and placement shortly.",
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "QA submission failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useMyCustomDesigns(page = 1) {
  const { isAuthenticated } = useAuthSession();
  return useQuery({
    queryKey: ["my-custom-designs", page],
    queryFn: () => fetchMyCustomDesignsApi(page),
    enabled: isAuthenticated,
  });
}

export function useBulkEstimate() {
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: estimateBulkOrderApi,
    onError: (err: Error) => {
      addToast({
        title: "Could not compute estimate",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useCreateBulkOrder() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: createBulkOrderApi,
    onSuccess: (req) => {
      queryClient.invalidateQueries({ queryKey: ["my-bulk-orders"] });
      addToast({
        title: `Bulk Request ${req.request_number} Submitted`,
        description: "Our campus & bulk desk will issue a formal quote soon.",
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Bulk inquiry failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useMyBulkOrders(page = 1) {
  const { isAuthenticated } = useAuthSession();
  return useQuery({
    queryKey: ["my-bulk-orders", page],
    queryFn: () => fetchMyBulkOrdersApi(page),
    enabled: isAuthenticated,
  });
}

export function useAcceptBulkQuote() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      requestNumber,
      quoteId,
    }: {
      requestNumber: string;
      quoteId: string;
    }) => acceptBulkQuoteApi(requestNumber, quoteId),
    onSuccess: (req) => {
      queryClient.invalidateQueries({ queryKey: ["my-bulk-orders"] });
      addToast({
        title: `Quote accepted for ${req.request_number}`,
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Could not accept quote",
        description: err.message,
        tone: "error",
      });
    },
  });
}
