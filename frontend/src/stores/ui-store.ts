"use client";

import { create } from "zustand";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: "default" | "accent" | "error";
}

const toastTimers = new Map<string, ReturnType<typeof setTimeout>>();

interface UiState {
  cartDrawerOpen: boolean;
  mobileMenuOpen: boolean;
  commandSearchOpen: boolean;
  toasts: ToastMessage[];
  setCartDrawerOpen: (open: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  setCommandSearchOpen: (open: boolean) => void;
  addToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  cartDrawerOpen: false,
  mobileMenuOpen: false,
  commandSearchOpen: false,
  toasts: [],
  setCartDrawerOpen: (open) => set({ cartDrawerOpen: open }),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  setCommandSearchOpen: (open) => set({ commandSearchOpen: open }),
  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { ...toast, id }],
    }));
    const timer = setTimeout(() => {
      toastTimers.delete(id);
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 3500);
    toastTimers.set(id, timer);
  },
  dismissToast: (id) => {
    const existingTimer = toastTimers.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      toastTimers.delete(id);
    }
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
}));
