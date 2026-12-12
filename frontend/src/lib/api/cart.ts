import { apiFetch } from "@/lib/api/client";
import type { Cart, DiscountPreview } from "@/types/catalogue";

function guestHeaders(guestToken?: string | null): HeadersInit {
  return guestToken ? { "X-Guest-Token": guestToken } : {};
}

export async function fetchCart(guestToken?: string | null): Promise<Cart> {
  const res = await apiFetch<Cart>("/cart", {
    headers: guestHeaders(guestToken),
  });
  return res.data;
}

export async function addCartItem(
  payload: {
    variant_id: string;
    quantity?: number;
    item_type?: "ready_made" | "custom_print";
    custom_design_id?: string | null;
  },
  guestToken?: string | null
): Promise<Cart> {
  const res = await apiFetch<Cart>("/cart/items", {
    method: "POST",
    headers: guestHeaders(guestToken),
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateCartItem(
  itemId: string,
  quantity: number,
  guestToken?: string | null
): Promise<Cart> {
  const res = await apiFetch<Cart>(`/cart/items/${itemId}`, {
    method: "PATCH",
    headers: guestHeaders(guestToken),
    body: JSON.stringify({ quantity }),
  });
  return res.data;
}

export async function removeCartItem(
  itemId: string,
  guestToken?: string | null
): Promise<Cart> {
  const res = await apiFetch<Cart>(`/cart/items/${itemId}`, {
    method: "DELETE",
    headers: guestHeaders(guestToken),
  });
  return res.data;
}

export async function applyCartDiscount(
  code: string,
  guestToken?: string | null
): Promise<DiscountPreview> {
  const res = await apiFetch<DiscountPreview>("/cart/apply-discount", {
    method: "POST",
    headers: guestHeaders(guestToken),
    body: JSON.stringify({ code }),
  });
  return res.data;
}
