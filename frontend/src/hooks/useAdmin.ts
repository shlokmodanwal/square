"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "@/hooks/useAuth";
import {
  adjustInventoryApi,
  createAdminDiscountApi,
  createCategoryApi,
  createProductApi,
  fetchAdminBulkOrdersApi,
  fetchAdminCustomersApi,
  fetchAdminDiscountsApi,
  fetchAdminOrdersApi,
  fetchAdminOverviewApi,
  fetchAdminProductsApi,
  fetchDesignReviewQueueApi,
  fetchInventoryApi,
  fetchInventoryMovementsApi,
  fetchSalesAnalyticsApi,
  issueAdminBulkQuoteApi,
  reviewCustomDesignApi,
  updateAdminBulkStatusApi,
  updateAdminDiscountApi,
  updateAdminOrderStatusApi,
  updateCustomerStatusApi,
  updateProductApi,
} from "@/lib/api/admin";
import { useUiStore } from "@/stores/ui-store";
import type { UserRole } from "@/types/common";

function useIsAdminOps() {
  const { user, isAuthenticated } = useAuthSession();
  return (
    isAuthenticated &&
    Boolean(user && ["admin", "super_admin"].includes(user.role))
  );
}

function useIsDesignReviewer() {
  const { user, isAuthenticated } = useAuthSession();
  return (
    isAuthenticated &&
    Boolean(
      user &&
        ["admin", "super_admin", "designer_reviewer"].includes(user.role)
    )
  );
}

export function useAdminOverview() {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "overview"],
    queryFn: fetchAdminOverviewApi,
    enabled: allowed,
  });
}

export function useSalesAnalytics(
  granularity: "daily" | "weekly" | "monthly" = "daily"
) {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "sales", granularity],
    queryFn: () => fetchSalesAnalyticsApi(granularity),
    enabled: allowed,
  });
}

export function useAdminProducts(params?: {
  status?: string;
  q?: string;
  page?: number;
  page_size?: number;
}) {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "products", params],
    queryFn: () => fetchAdminProductsApi(params),
    enabled: allowed,
  });
}

export function useAdminInventory(params?: {
  q?: string;
  low_stock_only?: boolean;
  page?: number;
}) {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "inventory", params],
    queryFn: () => fetchInventoryApi(params),
    enabled: allowed,
  });
}

export function useInventoryMovements(variantId: string | null) {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "inventory-movements", variantId],
    queryFn: () => fetchInventoryMovementsApi(variantId!),
    enabled: allowed && Boolean(variantId),
  });
}

export function useAdjustInventory() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      variantId,
      payload,
    }: {
      variantId: string;
      payload: Parameters<typeof adjustInventoryApi>[1];
    }) => adjustInventoryApi(variantId, payload),
    onSuccess: (msg) => {
      qc.invalidateQueries({ queryKey: ["admin", "inventory"] });
      qc.invalidateQueries({ queryKey: ["admin", "inventory-movements"] });
      qc.invalidateQueries({ queryKey: ["admin", "overview"] });
      addToast({ title: msg, tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Stock adjustment failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: createCategoryApi,
    onSuccess: (cat) => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      addToast({ title: `Category "${cat.name}" created`, tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Category creation failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: createProductApi,
    onSuccess: (prod) => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      qc.invalidateQueries({ queryKey: ["admin", "inventory"] });
      addToast({ title: `Created ${prod.title}`, tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Product creation failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: Parameters<typeof updateProductApi>[1];
    }) => updateProductApi(productId, payload),
    onSuccess: (prod) => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["admin", "products"] });
      qc.invalidateQueries({ queryKey: ["custom-blanks"] });
      addToast({
        title: `Updated ${prod.title}`,
        description: `Status: ${prod.status}`,
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Product update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useAdminOrders(params?: {
  status?: string;
  q?: string;
  page?: number;
}) {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "orders", params],
    queryFn: () => fetchAdminOrdersApi(params),
    enabled: allowed,
  });
}

export function useUpdateAdminOrderStatus() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      orderNumber,
      payload,
    }: {
      orderNumber: string;
      payload: Parameters<typeof updateAdminOrderStatusApi>[1];
    }) => updateAdminOrderStatusApi(orderNumber, payload),
    onSuccess: (ord) => {
      qc.invalidateQueries({ queryKey: ["admin", "orders"] });
      qc.invalidateQueries({ queryKey: ["admin", "overview"] });
      addToast({
        title: `Order ${ord.order_number} -> ${ord.order_status}`,
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Order update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useDesignReviewQueue(status = "pending_review", page = 1) {
  const allowed = useIsDesignReviewer();
  return useQuery({
    queryKey: ["admin", "design-queue", status, page],
    queryFn: () => fetchDesignReviewQueueApi(status, page),
    enabled: allowed,
  });
}

export function useReviewCustomDesign() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      designId,
      payload,
    }: {
      designId: string;
      payload: Parameters<typeof reviewCustomDesignApi>[1];
    }) => reviewCustomDesignApi(designId, payload),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["admin", "design-queue"] });
      qc.invalidateQueries({ queryKey: ["admin", "overview"] });
      addToast({
        title: `Design ${d.approval_status.replaceAll("_", " ")}`,
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Design review failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useAdminBulkOrders(status?: string, page = 1) {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "bulk-orders", status ?? "all", page],
    queryFn: () => fetchAdminBulkOrdersApi(status, page),
    enabled: allowed,
  });
}

export function useIssueBulkQuote() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      requestNumber,
      payload,
    }: {
      requestNumber: string;
      payload: Parameters<typeof issueAdminBulkQuoteApi>[1];
    }) => issueAdminBulkQuoteApi(requestNumber, payload),
    onSuccess: (req) => {
      qc.invalidateQueries({ queryKey: ["admin", "bulk-orders"] });
      addToast({
        title: `Quote issued for ${req.request_number}`,
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Quote creation failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useUpdateBulkStatus() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      requestNumber,
      payload,
    }: {
      requestNumber: string;
      payload: Parameters<typeof updateAdminBulkStatusApi>[1];
    }) => updateAdminBulkStatusApi(requestNumber, payload),
    onSuccess: (req) => {
      qc.invalidateQueries({ queryKey: ["admin", "bulk-orders"] });
      addToast({
        title: `Bulk order ${req.request_number} -> ${req.status}`,
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Bulk status update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useAdminCustomers(q?: string, page = 1) {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "customers", q ?? "", page],
    queryFn: () => fetchAdminCustomersApi(q, page),
    enabled: allowed,
  });
}

export function useUpdateCustomerStatus() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      userId,
      is_active,
      role,
    }: {
      userId: string;
      is_active?: boolean;
      role?: UserRole;
    }) => updateCustomerStatusApi(userId, { is_active, role }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "customers"] });
      addToast({ title: "Customer account updated", tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Customer update failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useAdminDiscounts() {
  const allowed = useIsAdminOps();
  return useQuery({
    queryKey: ["admin", "discounts"],
    queryFn: fetchAdminDiscountsApi,
    enabled: allowed,
  });
}

export function useCreateDiscount() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: createAdminDiscountApi,
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["admin", "discounts"] });
      addToast({ title: `Created promo ${d.code}`, tone: "accent" });
    },
    onError: (err: Error) => {
      addToast({
        title: "Could not create promo",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useToggleDiscount() {
  const qc = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  return useMutation({
    mutationFn: ({
      discountId,
      is_active,
    }: {
      discountId: string;
      is_active: boolean;
    }) => updateAdminDiscountApi(discountId, { is_active }),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["admin", "discounts"] });
      addToast({
        title: `${d.code} ${d.is_active ? "activated" : "paused"}`,
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Promo toggle failed",
        description: err.message,
        tone: "error",
      });
    },
  });
}
