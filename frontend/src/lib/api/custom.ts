import { apiFetch, type ApiEnvelope } from "@/lib/api/client";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import type { PrintMethod } from "@/types/common";
import type {
  BulkEstimate,
  BulkOrderRequest,
  CustomBlankProduct,
  CustomDesign,
  CustomDesignAssetInput,
  CustomDesignQuote,
  DesignLayerSpec,
  UploadSignature,
} from "@/types/custom";

export async function fetchCustomBlanksApi(): Promise<CustomBlankProduct[]> {
  const res = await apiFetch<CustomBlankProduct[]>("/custom-designs/blanks");
  return res.data;
}

function ensureGuestHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  if (useAuthStore.getState().accessToken) return {};
  const cart = useCartStore.getState();
  let tok = cart.guestToken;
  if (!tok || tok.length < 16) {
    tok =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `sqg_${crypto.randomUUID().replaceAll("-", "")}`
        : `sqg_${Date.now()}${Math.random().toString(36).slice(2, 18)}`;
    cart.setGuestToken(tok);
  }
  return { "X-Guest-Token": tok };
}

export async function getUploadSignatureApi(): Promise<UploadSignature> {
  const res = await apiFetch<UploadSignature>(
    "/custom-designs/upload-signature",
    {
      method: "POST",
      headers: ensureGuestHeaders(),
      body: JSON.stringify({ subfolder: "custom-designs" }),
    }
  );
  return res.data;
}

export async function uploadArtworkToCloudinary(
  file: File
): Promise<CustomDesignAssetInput> {
  const sig = await getUploadSignatureApi();
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.api_key);
  form.append("timestamp", String(sig.timestamp));
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  form.append("allowed_formats", sig.allowed_formats);

  const response = await fetch(sig.upload_url, {
    method: "POST",
    body: form,
  });
  if (!response.ok) {
    let reason = "Artwork upload to Cloudinary failed.";
    try {
      const errJson = (await response.json()) as {
        error?: { message?: string };
      };
      if (errJson?.error?.message) reason = errJson.error.message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(reason);
  }
  const uploaded = (await response.json()) as {
    public_id: string;
    secure_url: string;
    format?: string;
    width: number;
    height: number;
    bytes: number;
  };
  return {
    cloudinary_public_id: uploaded.public_id,
    original_url: uploaded.secure_url,
    mime_type: file.type || `image/${uploaded.format ?? "png"}`,
    width_px: uploaded.width,
    height_px: uploaded.height,
    file_size_bytes: uploaded.bytes,
  };
}

export async function quoteCustomDesignApi(payload: {
  blank_variant_id: string;
  print_method: PrintMethod;
  layers: DesignLayerSpec[];
  quantity: number;
}): Promise<CustomDesignQuote> {
  const res = await apiFetch<CustomDesignQuote>("/custom-designs/quote", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function createCustomDesignApi(
  payload: {
    blank_variant_id: string;
    title: string;
    print_method: PrintMethod;
    layers: DesignLayerSpec[];
    assets?: CustomDesignAssetInput[];
  },
  guestToken?: string | null
): Promise<CustomDesign> {
  const res = await apiFetch<CustomDesign>("/custom-designs", {
    method: "POST",
    headers: guestToken ? { "X-Guest-Token": guestToken } : {},
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function submitCustomDesignApi(
  designId: string,
  guestToken?: string | null
): Promise<CustomDesign> {
  const res = await apiFetch<CustomDesign>(
    `/custom-designs/${designId}/submit`,
    {
      method: "POST",
      headers: guestToken ? { "X-Guest-Token": guestToken } : {},
    }
  );
  return res.data;
}

export async function fetchMyCustomDesignsApi(
  page = 1
): Promise<ApiEnvelope<CustomDesign[]>> {
  return apiFetch<CustomDesign[]>(`/custom-designs?page=${page}`);
}

export async function estimateBulkOrderApi(payload: {
  blank_product_id: string;
  total_quantity: number;
  print_sides: number;
}): Promise<BulkEstimate> {
  const res = await apiFetch<BulkEstimate>("/bulk-orders/estimate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function createBulkOrderApi(payload: {
  organization_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  blank_product_id: string;
  custom_design_id?: string | null;
  size_breakdown: Record<string, number>;
  total_quantity: number;
  target_delivery_date?: string | null;
  notes?: string | null;
}): Promise<BulkOrderRequest> {
  const guestToken =
    typeof window !== "undefined" ? useCartStore.getState().guestToken : null;
  const res = await apiFetch<BulkOrderRequest>("/bulk-orders", {
    method: "POST",
    headers: guestToken ? { "X-Guest-Token": guestToken } : {},
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function fetchMyBulkOrdersApi(
  page = 1
): Promise<ApiEnvelope<BulkOrderRequest[]>> {
  return apiFetch<BulkOrderRequest[]>(`/bulk-orders?page=${page}`);
}

export async function acceptBulkQuoteApi(
  requestNumber: string,
  quoteId: string
): Promise<BulkOrderRequest> {
  const res = await apiFetch<BulkOrderRequest>(
    `/bulk-orders/${encodeURIComponent(requestNumber)}/quotes/${quoteId}/accept`,
    { method: "POST" }
  );
  return res.data;
}
