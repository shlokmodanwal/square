import { useAuthStore, type AuthUser } from "@/stores/auth-store";

export interface ApiErrorDetail {
  field?: string;
  issue: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: {
    request_id?: string | null;
    pagination?: {
      page: number;
      page_size: number;
      total_items: number;
      total_pages: number;
    } | null;
  };
  error?: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details: ApiErrorDetail[];

  constructor(
    message: string,
    status: number,
    code = "API_ERROR",
    details: ApiErrorDetail[] = []
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return (
      process.env.INTERNAL_API_BASE_URL ??
      process.env.NEXT_PUBLIC_API_BASE_URL ??
      "http://localhost:8000/api/v1"
    );
  }
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
}

export interface RefreshTokenData {
  access_token: string;
  token_type: string;
  expires_in_seconds: number;
  user: AuthUser;
}

let inFlightRefresh: Promise<RefreshTokenData | null> | null = null;

export async function refreshSessionWithMutex(): Promise<RefreshTokenData | null> {
  if (typeof window === "undefined") return null;
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "X-Requested-With": "XMLHttpRequest",
        },
      });
      if (!response.ok) {
        useAuthStore.getState().clearSession();
        return null;
      }
      const payload = (await response.json()) as ApiEnvelope<RefreshTokenData>;
      if (payload?.success && payload.data?.access_token) {
        useAuthStore
          .getState()
          .setSession(payload.data.user, payload.data.access_token);
        return payload.data;
      }
      useAuthStore.getState().clearSession();
      return null;
    } catch {
      useAuthStore.getState().clearSession();
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  _retried = false
): Promise<ApiEnvelope<T>> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;

  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!headers.has("Content-Type") && options.body && !isFormData) {
    headers.set("Content-Type", "application/json");
  }

  if (typeof window !== "undefined" && !headers.has("Authorization")) {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  const skipRefreshPaths = [
    "/auth/login",
    "/auth/register",
    "/auth/refresh",
    "/auth/logout",
    "/auth/forgot-password",
    "/auth/reset-password",
    "/auth/verify-email",
  ];
  if (
    response.status === 401 &&
    !_retried &&
    typeof window !== "undefined" &&
    !skipRefreshPaths.some((p) => normalizedPath.startsWith(p))
  ) {
    const refreshed = await refreshSessionWithMutex();
    if (refreshed?.access_token) {
      const retryHeaders = new Headers(options.headers);
      retryHeaders.set("Authorization", `Bearer ${refreshed.access_token}`);
      return apiFetch<T>(path, { ...options, headers: retryHeaders }, true);
    }
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || !payload.success) {
    throw new ApiClientError(
      payload?.error?.message ??
        `Request failed (${response.status || "network error"})`,
      response.status,
      payload?.error?.code ?? "API_ERROR",
      payload?.error?.details ?? []
    );
  }

  return payload;
}
