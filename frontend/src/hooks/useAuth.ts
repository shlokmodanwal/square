"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { CART_QUERY_KEY } from "@/hooks/useCart";
import {
  changePasswordApi,
  createAddressApi,
  deleteAddressApi,
  fetchAddressesApi,
  fetchNotificationsApi,
  loginApi,
  logoutApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  mergeGuestCartApi,
  registerApi,
  updateAddressApi,
  updateProfileApi,
  type Address,
} from "@/lib/api/auth";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

export function useAuthSession() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  return {
    user,
    accessToken,
    isAuthenticated: Boolean(user && accessToken),
    isHydrated,
  };
}

export function useLogin() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const guestToken = useCartStore((s) => s.guestToken);
  const clearCart = useCartStore((s) => s.clearCart);
  const addToast = useUiStore((s) => s.addToast);

  return useMutation({
    mutationFn: loginApi,
    onSuccess: async (data) => {
      setSession(data.user, data.access_token);
      if (guestToken) {
        try {
          await mergeGuestCartApi(guestToken);
          clearCart();
        } catch {
          // Non-blocking: user is still logged in
        }
      }
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      addToast({
        title: `Welcome back, ${data.user.full_name.split(" ")[0]}`,
        tone: "accent",
      });
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const guestToken = useCartStore((s) => s.guestToken);
  const clearCart = useCartStore((s) => s.clearCart);
  const addToast = useUiStore((s) => s.addToast);

  return useMutation({
    mutationFn: registerApi,
    onSuccess: async (data) => {
      setSession(data.user, data.access_token);
      if (guestToken) {
        try {
          await mergeGuestCartApi(guestToken);
          clearCart();
        } catch {
          // Non-blocking
        }
      }
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      addToast({
        title: "Account created",
        description: "Welcome to SQUARE.",
        tone: "accent",
      });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((s) => s.clearSession);
  const clearCart = useCartStore((s) => s.clearCart);
  const addToast = useUiStore((s) => s.addToast);

  return useMutation({
    mutationFn: logoutApi,
    onSettled: () => {
      clearSession();
      clearCart();
      queryClient.clear();
      addToast({ title: "Signed out" });
    },
  });
}

export function useUpdateProfile() {
  const setUser = useAuthStore((s) => s.setUser);
  const addToast = useUiStore((s) => s.addToast);

  return useMutation({
    mutationFn: updateProfileApi,
    onSuccess: (user) => {
      setUser(user);
      addToast({ title: "Profile updated", tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Profile update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useChangePassword() {
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: changePasswordApi,
    onSuccess: (msg) => {
      addToast({ title: msg, tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Password change failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useAddresses() {
  const { isAuthenticated } = useAuthSession();
  return useQuery({
    queryKey: ["addresses"],
    queryFn: fetchAddressesApi,
    enabled: isAuthenticated,
  });
}

export function useCreateAddress() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: createAddressApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["addresses"] });
      addToast({ title: "Address saved", tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Could not save address",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useUpdateAddress() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<Omit<Address, "id">>;
    }) => updateAddressApi(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["addresses"] });
      addToast({ title: "Address updated", tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Address update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: deleteAddressApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["addresses"] });
      addToast({ title: "Address removed" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Could not remove address",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useNotifications(page = 1) {
  const { isAuthenticated } = useAuthSession();
  return useQuery({
    queryKey: ["notifications", page],
    queryFn: () => fetchNotificationsApi(page),
    enabled: isAuthenticated,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: markNotificationReadApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err: Error) => {
      addToast({
        title: "Update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: markAllNotificationsReadApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      addToast({ title: "All notifications marked read", tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}
