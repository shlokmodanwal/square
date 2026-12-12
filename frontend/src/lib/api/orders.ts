import { apiFetch, type ApiEnvelope } from "@/lib/api/client";
import type {
  CheckoutPayload,
  CheckoutResponse,
  Order,
  VerifyPaymentPayload,
  VerifyPaymentResponse,
} from "@/types/orders";

export async function checkoutOrderApi(
  payload: CheckoutPayload,
  idempotencyKey: string,
  guestToken?: string | null
): Promise<CheckoutResponse> {
  const headers: Record<string, string> = {
    "Idempotency-Key": idempotencyKey,
  };
  if (guestToken) {
    headers["X-Guest-Token"] = guestToken;
  }
  const res = await apiFetch<CheckoutResponse>("/orders/checkout", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function verifyRazorpayPaymentApi(
  payload: VerifyPaymentPayload
): Promise<VerifyPaymentResponse> {
  const res = await apiFetch<VerifyPaymentResponse>(
    "/payments/razorpay/verify",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function fetchMyOrdersApi(
  page = 1
): Promise<ApiEnvelope<Order[]>> {
  return apiFetch<Order[]>(`/orders?page=${page}`);
}

export async function fetchOrderByNumberApi(
  orderNumber: string
): Promise<Order> {
  const res = await apiFetch<Order>(
    `/orders/${encodeURIComponent(orderNumber)}`
  );
  return res.data;
}

export async function trackOrderPublicApi(payload: {
  order_number: string;
  email: string;
}): Promise<Order> {
  const res = await apiFetch<Order>("/orders/track", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function cancelOrderApi(orderNumber: string): Promise<Order> {
  const res = await apiFetch<Order>(
    `/orders/${encodeURIComponent(orderNumber)}/cancel`,
    { method: "POST" }
  );
  return res.data;
}
