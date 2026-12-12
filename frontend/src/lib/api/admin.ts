import { apiFetch, type ApiEnvelope } from "@/lib/api/client";
import type {
  AdminCustomer,
  AdminDiscount,
  AnalyticsOverview,
  InventoryItem,
  InventoryMovement,
  SalesAnalytics,
} from "@/types/admin";
import type { CategoryNode, Product } from "@/types/catalogue";
import type { FitType, UserRole } from "@/types/common";
import type { BulkOrderRequest, CustomDesign } from "@/types/custom";
import type { Order } from "@/types/orders";

export async function fetchAdminOverviewApi(): Promise<AnalyticsOverview> {
  const res = await apiFetch<AnalyticsOverview>("/admin/analytics/overview");
  return res.data;
}

export async function fetchSalesAnalyticsApi(
  granularity: "daily" | "weekly" | "monthly" = "daily"
): Promise<SalesAnalytics> {
  const res = await apiFetch<SalesAnalytics>(
    `/admin/analytics/sales-series?granularity=${granularity}`
  );
  return res.data;
}

export async function fetchAdminProductsApi(params?: {
  status?: string;
  q?: string;
  page?: number;
  page_size?: number;
}): Promise<ApiEnvelope<Product[]>> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== "all") {
    qs.set("status", params.status);
  }
  if (params?.q) qs.set("q", params.q);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.page_size) qs.set("page_size", String(params.page_size));
  const query = qs.toString();
  return apiFetch<Product[]>(`/admin/products${query ? `?${query}` : ""}`);
}

export async function fetchInventoryApi(params?: {
  q?: string;
  low_stock_only?: boolean;
  page?: number;
}): Promise<ApiEnvelope<InventoryItem[]>> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.low_stock_only) qs.set("low_stock_only", "true");
  if (params?.page) qs.set("page", String(params.page));
  const query = qs.toString();
  return apiFetch<InventoryItem[]>(`/inventory${query ? `?${query}` : ""}`);
}

export async function adjustInventoryApi(
  variantId: string,
  payload: {
    delta: number;
    reason: "restock" | "manual_adjustment" | "return";
    notes?: string;
  }
): Promise<string> {
  const res = await apiFetch<{ message: string }>(
    `/inventory/${variantId}/adjust`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return res.data.message;
}

export async function fetchInventoryMovementsApi(
  variantId: string
): Promise<InventoryMovement[]> {
  const res = await apiFetch<InventoryMovement[]>(
    `/inventory/${variantId}/movements`
  );
  return res.data;
}

export async function createCategoryApi(payload: {
  name: string;
}): Promise<Omit<CategoryNode, "children">> {
  const res = await apiFetch<Omit<CategoryNode, "children">>("/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function createProductApi(payload: {
  category_id: string;
  title: string;
  sku_prefix: string;
  description: string;
  fabric_gsm?: number;
  fit_type: FitType;
  base_price_paise: number;
  is_customizable_blank: boolean;
  status: "draft" | "active" | "archived";
  variants: {
    sku: string;
    size: string;
    color_name: string;
    color_hex: string;
    initial_stock: number;
  }[];
}): Promise<Product> {
  const res = await apiFetch<Product>("/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateProductApi(
  productId: string,
  payload: {
    status?: "draft" | "active" | "archived";
    is_customizable_blank?: boolean;
  }
): Promise<Product> {
  const res = await apiFetch<Product>(`/products/${productId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function fetchAdminOrdersApi(params?: {
  status?: string;
  q?: string;
  page?: number;
}): Promise<ApiEnvelope<Order[]>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.q) qs.set("q", params.q);
  if (params?.page) qs.set("page", String(params.page));
  const query = qs.toString();
  return apiFetch<Order[]>(`/admin/orders${query ? `?${query}` : ""}`);
}

export async function updateAdminOrderStatusApi(
  orderNumber: string,
  payload: {
    order_status: string;
    courier_name?: string;
    tracking_number?: string;
    note?: string;
  }
): Promise<Order> {
  const res = await apiFetch<Order>(
    `/admin/orders/${encodeURIComponent(orderNumber)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function fetchDesignReviewQueueApi(
  status = "pending_review",
  page = 1
): Promise<ApiEnvelope<CustomDesign[]>> {
  return apiFetch<CustomDesign[]>(
    `/admin/custom-designs/queue?status=${encodeURIComponent(status)}&page=${page}`
  );
}

export async function reviewCustomDesignApi(
  designId: string,
  payload: {
    decision: "approved" | "changes_requested" | "rejected";
    feedback?: string;
  }
): Promise<CustomDesign> {
  const res = await apiFetch<CustomDesign>(
    `/admin/custom-designs/${designId}/review`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function fetchAdminBulkOrdersApi(
  status?: string,
  page = 1
): Promise<ApiEnvelope<BulkOrderRequest[]>> {
  const qs = new URLSearchParams();
  if (status) qs.set("status", status);
  qs.set("page", String(page));
  return apiFetch<BulkOrderRequest[]>(`/admin/bulk-orders?${qs.toString()}`);
}

export async function issueAdminBulkQuoteApi(
  requestNumber: string,
  payload: {
    unit_price_paise: number;
    setup_fee_paise: number;
    valid_days: number;
  }
): Promise<BulkOrderRequest> {
  const res = await apiFetch<BulkOrderRequest>(
    `/admin/bulk-orders/${encodeURIComponent(requestNumber)}/quotes`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function updateAdminBulkStatusApi(
  requestNumber: string,
  payload: { status: string; note?: string }
): Promise<BulkOrderRequest> {
  const res = await apiFetch<BulkOrderRequest>(
    `/admin/bulk-orders/${encodeURIComponent(requestNumber)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function fetchAdminCustomersApi(
  q?: string,
  page = 1
): Promise<ApiEnvelope<AdminCustomer[]>> {
  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  qs.set("page", String(page));
  return apiFetch<AdminCustomer[]>(`/admin/customers?${qs.toString()}`);
}

export async function updateCustomerStatusApi(
  userId: string,
  payload: { is_active?: boolean; role?: UserRole }
): Promise<{ id: string; is_active: boolean; role: UserRole }> {
  const res = await apiFetch<{ id: string; is_active: boolean; role: UserRole }>(
    `/admin/customers/${userId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function fetchAdminDiscountsApi(): Promise<AdminDiscount[]> {
  const res = await apiFetch<AdminDiscount[]>("/admin/discounts");
  return res.data;
}

export async function createAdminDiscountApi(payload: {
  code: string;
  discount_type: "percentage" | "fixed_paise";
  value: number;
  min_order_paise: number;
  max_discount_paise?: number | null;
  usage_limit?: number | null;
}): Promise<AdminDiscount> {
  const res = await apiFetch<AdminDiscount>("/admin/discounts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminDiscountApi(
  discountId: string,
  payload: { is_active?: boolean }
): Promise<AdminDiscount> {
  const res = await apiFetch<AdminDiscount>(`/admin/discounts/${discountId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}
