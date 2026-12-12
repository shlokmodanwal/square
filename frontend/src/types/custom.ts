import type { ProductVariant } from "@/types/catalogue";
import type { FitType, PrintMethod } from "@/types/common";

export interface DesignLayerSpec {
  id: string;
  layer_type: "artwork" | "text";
  side: "front" | "back" | "sleeve";
  x_percent: number;
  y_percent: number;
  scale: number;
  rotation_deg: number;
  asset_url?: string | null;
  cloudinary_public_id?: string | null;
  text?: string | null;
  font_family?: string | null;
  color_hex?: string | null;
  font_size_px?: number | null;
}

export interface CustomDesignTemplate {
  id: string | null;
  product_id: string;
  print_methods: PrintMethod[];
  front_zone_json: Record<string, number>;
  back_zone_json: Record<string, number> | null;
  sleeve_zone_json: Record<string, number> | null;
  base_print_fee_paise: number;
  extra_side_fee_paise: number;
  text_layer_fee_paise: number;
}

export interface CustomBlankProduct {
  id: string;
  title: string;
  slug: string;
  description: string;
  fabric_gsm: number | null;
  fit_type: FitType;
  base_price_paise: number;
  variants: ProductVariant[];
  template: CustomDesignTemplate;
}

export interface UploadSignature {
  cloud_name: string;
  api_key: string;
  timestamp: number;
  folder: string;
  allowed_formats: string;
  signature: string;
  upload_url: string;
}

export interface CustomDesignQuote {
  blank_price_paise: number;
  base_print_fee_paise: number;
  method_surcharge_paise: number;
  extra_sides_fee_paise: number;
  text_layers_fee_paise: number;
  unit_price_paise: number;
  quantity: number;
  total_price_paise: number;
}

export interface CustomDesignAssetInput {
  cloudinary_public_id: string;
  original_url: string;
  mime_type: string;
  width_px: number;
  height_px: number;
  dpi?: number | null;
  file_size_bytes: number;
}

export interface CustomDesignAsset extends CustomDesignAssetInput {
  id: string;
}

export interface CustomDesign {
  id: string;
  user_id: string | null;
  session_token: string | null;
  blank_variant_id: string;
  title: string;
  print_method: PrintMethod;
  design_spec_json: { layers: DesignLayerSpec[] };
  preview_front_url: string | null;
  preview_back_url: string | null;
  calculated_unit_price_paise: number;
  approval_status:
    | "draft"
    | "pending_review"
    | "approved"
    | "changes_requested"
    | "rejected";
  created_at: string;
  updated_at: string;
  assets: CustomDesignAsset[];
  approvals: {
    id: string;
    reviewer_id: string | null;
    decision: string;
    feedback: string | null;
    created_at: string;
  }[];
}

export interface BulkEstimate {
  total_quantity: number;
  discount_percent: number;
  estimated_unit_price_paise: number;
  estimated_total_paise: number;
}

export interface BulkOrderQuote {
  id: string;
  version: number;
  unit_price_paise: number;
  setup_fee_paise: number;
  total_paise: number;
  valid_until: string;
  status: string;
  created_at: string;
}

export interface BulkOrderRequest {
  id: string;
  request_number: string;
  organization_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  blank_product_id: string;
  custom_design_id: string | null;
  size_breakdown_json: Record<string, number>;
  total_quantity: number;
  target_delivery_date: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  quotes: BulkOrderQuote[];
}
