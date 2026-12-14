import {
  apiFetch,
  ApiClientError,
  refreshSessionWithMutex,
  type ApiEnvelope,
} from "@/lib/api/client";
import type { AuthUser } from "@/stores/auth-store";

export interface TokenPayload {
  access_token: string;
  token_type: string;
  expires_in_seconds: number;
  user: AuthUser;
}

export interface Address {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
}

export interface NotificationItem {
  id: string;
  channel: string;
  event_type: string;
  title: string;
  body: string;
  metadata_json: Record<string, unknown> | null;
  is_read: boolean;
  sent_at: string | null;
  created_at: string;
}

export async function loginApi(payload: {
  email: string;
  password: string;
}): Promise<TokenPayload> {
  const res = await apiFetch<TokenPayload>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function registerApi(payload: {
  full_name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<TokenPayload> {
  const res = await apiFetch<TokenPayload>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function refreshSessionApi(): Promise<TokenPayload> {
  const data = await refreshSessionWithMutex();
  if (!data) {
    throw new ApiClientError("No active session", 401, "UNAUTHORIZED");
  }
  return data;
}

export async function logoutApi(): Promise<void> {
  await apiFetch<{ message: string }>("/auth/logout", {
    method: "POST",
    headers: {
      "X-Requested-With": "XMLHttpRequest",
    },
  });
}

export async function forgotPasswordApi(email: string): Promise<string> {
  const res = await apiFetch<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  return res.data.message;
}

export async function resetPasswordApi(payload: {
  token: string;
  new_password: string;
}): Promise<string> {
  const res = await apiFetch<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data.message;
}

export async function verifyEmailApi(token: string): Promise<string> {
  const res = await apiFetch<{ message: string }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
  return res.data.message;
}

export async function resendVerificationApi(): Promise<string> {
  const res = await apiFetch<{ message: string }>("/auth/resend-verification", {
    method: "POST",
  });
  return res.data.message;
}

export async function mergeGuestCartApi(guestToken: string): Promise<void> {
  await apiFetch("/cart/merge", {
    method: "POST",
    headers: { "X-Guest-Token": guestToken },
  });
}

export async function updateProfileApi(payload: {
  full_name?: string;
  phone?: string | null;
}): Promise<AuthUser> {
  const res = await apiFetch<AuthUser>("/users/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function changePasswordApi(payload: {
  current_password: string;
  new_password: string;
}): Promise<string> {
  const res = await apiFetch<{ message: string }>("/users/me/password", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data.message;
}

export async function fetchAddressesApi(): Promise<Address[]> {
  const res = await apiFetch<Address[]>("/users/me/addresses");
  return res.data;
}

export async function createAddressApi(
  payload: Omit<Address, "id">
): Promise<Address> {
  const res = await apiFetch<Address>("/users/me/addresses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAddressApi(
  id: string,
  payload: Partial<Omit<Address, "id">>
): Promise<Address> {
  const res = await apiFetch<Address>(`/users/me/addresses/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteAddressApi(id: string): Promise<void> {
  await apiFetch(`/users/me/addresses/${id}`, { method: "DELETE" });
}

export async function fetchNotificationsApi(
  page = 1
): Promise<ApiEnvelope<NotificationItem[]>> {
  return apiFetch<NotificationItem[]>(`/notifications?page=${page}`);
}

export async function markNotificationReadApi(
  id: string
): Promise<NotificationItem> {
  const res = await apiFetch<NotificationItem>(`/notifications/${id}/read`, {
    method: "PATCH",
  });
  return res.data;
}

export async function markAllNotificationsReadApi(): Promise<void> {
  await apiFetch("/notifications/read-all", { method: "POST" });
}
