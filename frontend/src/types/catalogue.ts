import type { FitType, SizeCode } from "@/types/common";

export interface CategoryNode {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  children: CategoryNode[];
}

export interface Collection {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  description: string | null;
  hero_image_url: string | null;
  is_limited_drop: boolean;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
}

export interface College {
  id: string;
  name: string;
  short_code: string;
  slug: string;
  city: string;
  state: string;
  crest_image_url: string | null;
  accent_hex: string | null;
  is_verified: boolean;
}

export interface CollegeDrop {
  id: string;
  college_id: string;
  title: string;
  slug: string;
  batch_year: number | null;
  banner_url: string | null;
  drop_starts_at: string | null;
  drop_ends_at: string | null;
  is_active: boolean;
}

export interface ProductVariant {
  id: string;
  sku: string;
  size: SizeCode;
  color_name: string;
  color_hex: string;
  price_override_paise: number | null;
  weight_grams: number;
  is_active: boolean;
  available_quantity: number;
}

export interface ProductImage {
  id: string;
  variant_color: string | null;
  cloudinary_public_id: string;
  url: string;
  alt_text: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  college_drop_id: string | null;
  title: string;
  slug: string;
  sku_prefix: string;
  description: string;
  fabric_gsm: number | null;
  fit_type: FitType;
  base_price_paise: number;
  compare_at_price_paise: number | null;
  is_customizable_blank: boolean;
  status: "draft" | "active" | "archived";
  avg_rating: string;
  review_count: number;
  variants: ProductVariant[];
  images: ProductImage[];
}

export interface ProductReview {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  title: string | null;
  body: string | null;
  is_verified_purchase: boolean;
  created_at: string;
}

export interface ProductListFilters {
  q?: string;
  category?: string;
  collection?: string;
  college_drop?: string;
  size?: string;
  color?: string;
  fit?: string;
  min_price?: number;
  max_price?: number;
  customizable_only?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "rating";
  page?: number;
  page_size?: number;
}

export interface CartItem {
  id: string;
  item_type: "ready_made" | "custom_print";
  variant_id: string;
  custom_design_id: string | null;
  product_id: string;
  product_slug: string;
  product_title: string;
  sku: string;
  size: string;
  color_name: string;
  color_hex: string;
  image_url: string | null;
  quantity: number;
  available_quantity: number;
  unit_price_paise: number;
  line_total_paise: number;
}

export interface Cart {
  id: string | null;
  guest_token: string | null;
  items: CartItem[];
  item_count: number;
  subtotal_paise: number;
}

export interface DiscountPreview {
  code: string;
  discount_type: string;
  discount_paise: number;
  subtotal_paise: number;
  estimated_total_paise: number;
}
