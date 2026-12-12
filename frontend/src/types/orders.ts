export interface ShippingAddressInput {
  recipient_name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postal_code: string;
  country?: string;
}

export interface OrderItem {
  id: string;
  item_type: "ready_made" | "custom_print";
  variant_id: string;
  custom_design_id: string | null;
  product_title_snapshot: string;
  variant_label_snapshot: string;
  sku_snapshot: string;
  design_snapshot_json: Record<string, unknown> | null;
  quantity: number;
  unit_price_paise: number;
  line_total_paise: number;
  production_status: string;
}

export interface OrderStatusHistoryEntry {
  id: string;
  from_status: string | null;
  to_status: string;
  note: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string | null;
  guest_email: string | null;
  subtotal_paise: number;
  discount_paise: number;
  shipping_paise: number;
  tax_paise: number;
  total_paise: number;
  currency: string;
  shipping_address_snapshot: ShippingAddressInput;
  order_status: string;
  payment_status: string;
  tracking_number: string | null;
  courier_name: string | null;
  created_at: string;
  items: OrderItem[];
  status_history: OrderStatusHistoryEntry[];
}

export interface CheckoutPayload {
  address_id?: string;
  shipping_address?: ShippingAddressInput;
  guest_email?: string;
  promo_code?: string;
}

export interface CheckoutResponse {
  order: Order;
  payment: {
    razorpay_order_id: string;
    razorpay_key_id: string;
    amount_paise: number;
    currency: string;
  };
}

export interface VerifyPaymentPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface VerifyPaymentResponse {
  order_number: string;
  order_status: string;
  payment_status: string;
  already_processed: boolean;
  payment: {
    id: string;
    provider: string;
    razorpay_order_id: string;
    razorpay_payment_id: string | null;
    amount_paise: number;
    currency: string;
    status: string;
    created_at: string;
  };
}
