import { apiFetch, type ApiEnvelope } from "@/lib/api/client";
import type {
  CategoryNode,
  Collection,
  College,
  CollegeDrop,
  Product,
  ProductListFilters,
  ProductReview,
} from "@/types/catalogue";

export async function fetchProducts(
  filters: ProductListFilters = {}
): Promise<ApiEnvelope<Product[]>> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });
  const query = params.toString();
  return apiFetch<Product[]>(`/products${query ? `?${query}` : ""}`);
}

export async function fetchProductBySlug(slug: string): Promise<Product> {
  const res = await apiFetch<Product>(`/products/${encodeURIComponent(slug)}`);
  return res.data;
}

export async function fetchRelatedProducts(slug: string): Promise<Product[]> {
  const res = await apiFetch<Product[]>(
    `/products/${encodeURIComponent(slug)}/related`
  );
  return res.data;
}

export async function fetchProductReviews(
  slug: string,
  page = 1
): Promise<ApiEnvelope<ProductReview[]>> {
  return apiFetch<ProductReview[]>(
    `/products/${encodeURIComponent(slug)}/reviews?page=${page}`
  );
}

export async function createProductReviewApi(
  slug: string,
  payload: { rating: number; title?: string; body?: string }
): Promise<ProductReview> {
  const res = await apiFetch<ProductReview>(
    `/products/${encodeURIComponent(slug)}/reviews`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function fetchCategories(): Promise<CategoryNode[]> {
  const res = await apiFetch<CategoryNode[]>("/categories");
  return res.data;
}

export async function fetchCollections(): Promise<Collection[]> {
  const res = await apiFetch<Collection[]>("/collections");
  return res.data;
}

export async function fetchCollectionBySlug(slug: string): Promise<Collection> {
  const res = await apiFetch<Collection>(
    `/collections/${encodeURIComponent(slug)}`
  );
  return res.data;
}

export async function fetchColleges(q?: string): Promise<College[]> {
  const query = q ? `?q=${encodeURIComponent(q)}` : "";
  const res = await apiFetch<College[]>(`/college-edition/colleges${query}`);
  return res.data;
}

export async function fetchCollegeDrops(): Promise<CollegeDrop[]> {
  const res = await apiFetch<CollegeDrop[]>("/college-edition/drops");
  return res.data;
}
