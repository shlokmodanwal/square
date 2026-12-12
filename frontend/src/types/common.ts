export type UserRole =
  | "customer"
  | "designer_reviewer"
  | "admin"
  | "super_admin";

export type FitType = "oversized" | "boxy" | "regular" | "relaxed";

export type SizeCode = "XS" | "S" | "M" | "L" | "XL" | "XXL";

export type PrintMethod = "DTG" | "SCREEN" | "PUFF" | "EMBROIDERY";

export interface PaginationMeta {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}
