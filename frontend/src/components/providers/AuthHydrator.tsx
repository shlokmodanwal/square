"use client";

import { useEffect } from "react";

import { refreshSessionWithMutex } from "@/lib/api/client";
import { useAuthStore } from "@/stores/auth-store";

export function AuthHydrator() {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);

  useEffect(() => {
    if (isHydrated) return;
    let active = true;
    refreshSessionWithMutex()
      .then((data) => {
        if (!active) return;
        if (data) {
          setSession(data.user, data.access_token);
        } else {
          clearSession();
        }
      })
      .catch(() => {
        if (active) clearSession();
      });
    return () => {
      active = false;
    };
  }, [isHydrated, setSession, clearSession]);

  return null;
}
