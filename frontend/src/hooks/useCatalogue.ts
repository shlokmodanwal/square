"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createProductReviewApi,
  fetchCategories,
  fetchCollectionBySlug,
  fetchCollections,
  fetchCollegeDrops,
  fetchColleges,
  fetchProductBySlug,
  fetchProductReviews,
  fetchProducts,
  fetchRelatedProducts,
} from "@/lib/api/catalogue";
import { useUiStore } from "@/stores/ui-store";
import type { ProductListFilters } from "@/types/catalogue";

export function useProducts(filters: ProductListFilters = {}) {
  return useQuery({
    queryKey: ["products", filters],
    queryFn: () => fetchProducts(filters),
  });
}

export function useProduct(slug: string) {
  return useQuery({
    queryKey: ["product", slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: Boolean(slug),
  });
}

export function useRelatedProducts(slug: string) {
  return useQuery({
    queryKey: ["product-related", slug],
    queryFn: () => fetchRelatedProducts(slug),
    enabled: Boolean(slug),
  });
}

export function useProductReviews(slug: string, page = 1) {
  return useQuery({
    queryKey: ["product-reviews", slug, page],
    queryFn: () => fetchProductReviews(slug, page),
    enabled: Boolean(slug),
  });
}

export function useCreateProductReview(slug: string) {
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  return useMutation({
    mutationFn: (payload: { rating: number; title?: string; body?: string }) =>
      createProductReviewApi(slug, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["product-reviews", slug] });
      queryClient.invalidateQueries({ queryKey: ["product", slug] });
      addToast({
        title: "Review published",
        description: "Thank you for sharing feedback on this garment.",
        tone: "accent",
      });
    },
    onError: (err: Error) => {
      addToast({
        title: "Could not submit review",
        description: err.message,
        tone: "error",
      });
    },
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 5 * 60_000,
  });
}

export function useCollections() {
  return useQuery({
    queryKey: ["collections"],
    queryFn: fetchCollections,
    staleTime: 2 * 60_000,
  });
}

export function useCollection(slug: string) {
  return useQuery({
    queryKey: ["collection", slug],
    queryFn: () => fetchCollectionBySlug(slug),
    enabled: Boolean(slug),
  });
}

export function useColleges(q?: string) {
  return useQuery({
    queryKey: ["colleges", q ?? ""],
    queryFn: () => fetchColleges(q),
    staleTime: 5 * 60_000,
  });
}

export function useCollegeDrops() {
  return useQuery({
    queryKey: ["college-drops"],
    queryFn: fetchCollegeDrops,
    staleTime: 2 * 60_000,
  });
}
