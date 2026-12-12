import type { UserRole } from "@/types/common";

export interface AnalyticsOverview {
  total_revenue_paise: number;
  total_orders: number;
  average_order_value_paise: number;
  ready_made_revenue_paise: number;
  custom_print_revenue_paise: number;
  pending_design_reviews: number;
  open_bulk_requests: number;
  low_stock_sku_count: number;
  total_customers: number;
}

export interface SalesSeriesPoint {
  bucket: string;
  order_count: number;
  revenue_paise: number;
}

export interface TopSkuItem {
  sku: string;
  product_title: string;
  units_sold: number;
  revenue_paise: number;
}

export interface SalesAnalytics {
  series: SalesSeriesPoint[];
  top_skus: TopSkuItem[];
}

export interface InventoryItem {
  variant_id: string;
  sku: string;
  product_title: string;
  size: string;
  color_name: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  available_quantity: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
}

export interface InventoryMovement {
  id: string;
  variant_id: string;
  delta: number;
  reason: string;
  reference_id: string | null;
  actor_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface AdminCustomer {
  id: string;
  email: string;
  phone: string | null;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  order_count: number;
  total_spent_paise: number;
}

export interface AdminDiscount {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed_paise";
  value: number;
  min_order_paise: number;
  max_discount_paise: number | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  created_at: string;
}
