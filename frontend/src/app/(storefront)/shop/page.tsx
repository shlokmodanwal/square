"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import {
  mapApiProductToCard,
  ProductCard,
} from "@/components/storefront/ProductCard";
import { SectionHeader } from "@/components/storefront/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories, useProducts } from "@/hooks/useCatalogue";
import type { ProductListFilters } from "@/types/catalogue";
import type { FitType, SizeCode } from "@/types/common";

const FITS: FitType[] = ["oversized", "boxy", "regular", "relaxed"];
const SIZES: SizeCode[] = ["XS", "S", "M", "L", "XL", "XXL"];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest Drops" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "rating", label: "Top Rated" },
];

function parseFiltersFromSearchParams(
  sp: Readonly<URLSearchParams>
): ProductListFilters {
  const sortParam = sp.get("sort");
  const sort: ProductListFilters["sort"] =
    sortParam === "price_asc" ||
    sortParam === "price_desc" ||
    sortParam === "rating" ||
    sortParam === "newest"
      ? sortParam
      : "newest";
  const pageRaw = Number(sp.get("page") ?? "1");

  return {
    q: sp.get("q") || undefined,
    category: sp.get("category") || undefined,
    collection: sp.get("collection") || undefined,
    college_drop: sp.get("college_drop") || undefined,
    fit: sp.get("fit") || undefined,
    size: sp.get("size") || undefined,
    customizable_only:
      sp.get("customizable_only") === "true" ? true : undefined,
    sort,
    page: Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1,
    page_size: 12,
  };
}

function ShopContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const searchKey = searchParams.toString();

  const [filters, setFilters] = useState<ProductListFilters>(() =>
    parseFiltersFromSearchParams(searchParams)
  );
  const [searchInput, setSearchInput] = useState(
    () => searchParams.get("q") ?? ""
  );
  const [mobileFilterSheetOpen, setMobileFilterSheetOpen] = useState(false);

  useEffect(() => {
    const parsed = parseFiltersFromSearchParams(
      new URLSearchParams(searchKey)
    );
    setFilters(parsed);
    setSearchInput(parsed.q ?? "");
  }, [searchKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const normalized = searchInput.trim() || undefined;
      setFilters((prev) => {
        if (prev.q === normalized) return prev;
        return { ...prev, q: normalized, page: 1 };
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (filters.q) nextParams.set("q", filters.q);
    if (filters.category) nextParams.set("category", filters.category);
    if (filters.collection) nextParams.set("collection", filters.collection);
    if (filters.college_drop) nextParams.set("college_drop", filters.college_drop);
    if (filters.fit) nextParams.set("fit", filters.fit);
    if (filters.size) nextParams.set("size", filters.size);
    if (filters.customizable_only) nextParams.set("customizable_only", "true");
    if (filters.sort && filters.sort !== "newest") nextParams.set("sort", filters.sort);
    if (filters.page && filters.page > 1) nextParams.set("page", String(filters.page));

    const nextQuery = nextParams.toString();
    if (nextQuery !== searchKey) {
      router.replace(`${pathname}${nextQuery ? `?${nextQuery}` : ""}`, {
        scroll: false,
      });
    }
  }, [filters, pathname, router, searchKey]);

  const { data: categories } = useCategories();
  const {
    data: productsEnvelope,
    isLoading,
    isError,
    refetch,
  } = useProducts(filters);

  const products = productsEnvelope?.data ?? [];
  const pagination = productsEnvelope?.meta?.pagination;

  const updateFilter = <K extends keyof ProductListFilters>(
    key: K,
    value: ProductListFilters[K]
  ) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? (value as number) : 1,
    }));
    if (key === "page") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const clearFilters = () => {
    setSearchInput("");
    setFilters({ page: 1, page_size: 12, sort: "newest" });
  };

  const activeFilterPills: { label: string; onClear: () => void }[] = [];
  if (filters.category) {
    activeFilterPills.push({
      label: `Category: ${filters.category}`,
      onClear: () => updateFilter("category", undefined),
    });
  }
  if (filters.fit) {
    activeFilterPills.push({
      label: `Fit: ${filters.fit}`,
      onClear: () => updateFilter("fit", undefined),
    });
  }
  if (filters.size) {
    activeFilterPills.push({
      label: `Size: ${filters.size}`,
      onClear: () => updateFilter("size", undefined),
    });
  }
  if (filters.customizable_only) {
    activeFilterPills.push({
      label: "Custom Blanks Only",
      onClear: () => updateFilter("customizable_only", undefined),
    });
  }
  if (filters.q) {
    activeFilterPills.push({
      label: `Search: "${filters.q}"`,
      onClear: () => {
        setSearchInput("");
        updateFilter("q", undefined);
      },
    });
  }

  const filterFormContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-semibold uppercase tracking-wider">
          Filters
        </span>
        {activeFilterPills.length > 0 ? (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex min-h-[32px] items-center gap-1 font-mono text-[11px] uppercase text-square-secondary hover:text-square-primary"
          >
            <X className="h-3 w-3" />
            Reset All
          </button>
        ) : null}
      </div>

      {categories && categories.length > 0 ? (
        <div className="space-y-2.5">
          <p className="font-mono text-xs uppercase tracking-wider text-square-secondary">
            Category
          </p>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const active = filters.category === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updateFilter("category", active ? undefined : cat.slug)
                  }
                  className={`min-h-[40px] rounded-[2px] px-3.5 py-2 text-xs font-medium transition-colors sm:min-h-[34px] sm:py-1.5 ${
                    active
                      ? "bg-square-primary text-square-bg"
                      : "border border-square-primary/15 bg-square-bg text-square-primary hover:bg-square-card"
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="space-y-2.5">
        <p className="font-mono text-xs uppercase tracking-wider text-square-secondary">
          Silhouette Fit
        </p>
        <div className="flex flex-wrap gap-2">
          {FITS.map((fit) => {
            const active = filters.fit === fit;
            return (
              <button
                key={fit}
                type="button"
                aria-pressed={active}
                onClick={() => updateFilter("fit", active ? undefined : fit)}
                className={`min-h-[40px] rounded-[2px] px-3.5 py-2 text-xs font-medium capitalize transition-colors sm:min-h-[34px] sm:py-1.5 ${
                  active
                    ? "bg-square-primary text-square-bg"
                    : "border border-square-primary/15 bg-square-bg text-square-primary hover:bg-square-card"
                }`}
              >
                {fit}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="font-mono text-xs uppercase tracking-wider text-square-secondary">
          Size
        </p>
        <div className="grid grid-cols-3 gap-2">
          {SIZES.map((size) => {
            const active = filters.size === size;
            return (
              <button
                key={size}
                type="button"
                aria-pressed={active}
                onClick={() => updateFilter("size", active ? undefined : size)}
                className={`h-11 rounded-[2px] border font-mono text-xs font-medium transition-colors sm:h-10 ${
                  active
                    ? "border-square-primary bg-square-primary text-square-bg"
                    : "border-square-primary/15 bg-square-bg text-square-primary hover:border-square-primary"
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-[2px] border border-square-primary/15 bg-square-bg px-3.5 py-2.5">
        <span className="text-xs font-medium">Custom Print Blanks Only</span>
        <input
          type="checkbox"
          checked={Boolean(filters.customizable_only)}
          onChange={(e) =>
            updateFilter("customizable_only", e.target.checked || undefined)
          }
          className="h-4 w-4 accent-square-primary"
        />
      </label>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Ready-Made Catalogue"
        title="All Merchandise"
        description="Heavyweight oversized tees, limited graphic drops, and print-ready blanks."
      />

      {/* Search, Mobile Filter Trigger, & Sleek Custom Sort Dropdown */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2.5">
          <div className="relative flex-1 sm:max-w-sm">
            <Input
              aria-label="Search products"
              placeholder="Search silhouettes, GSM, drops..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pr-10"
            />
            {searchInput ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput("");
                  updateFilter("q", undefined);
                }}
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center text-square-secondary hover:text-square-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <Button
            variant="outline"
            size="md"
            className="shrink-0 lg:hidden"
            onClick={() => setMobileFilterSheetOpen(true)}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>
              Filters
              {activeFilterPills.length > 0
                ? ` (${activeFilterPills.length})`
                : ""}
            </span>
          </Button>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          {pagination ? (
            <span className="font-mono text-[11px] uppercase tracking-wider text-square-secondary">
              {pagination.total_items} piece
              {pagination.total_items === 1 ? "" : "s"}
            </span>
          ) : null}
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs uppercase tracking-wider text-square-secondary">
              Sort
            </span>
            <DropdownSelect
              id="shop-sort"
              label="Sort products"
              value={filters.sort ?? "newest"}
              options={SORT_OPTIONS}
              onChange={(val) =>
                updateFilter("sort", val as ProductListFilters["sort"])
              }
              className="w-48"
            />
          </div>
        </div>
      </div>

      {/* Removable Active Filter Pills */}
      {activeFilterPills.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {activeFilterPills.map((pill) => (
            <button
              key={pill.label}
              type="button"
              onClick={pill.onClear}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-square-primary/20 bg-square-card px-2.5 py-1 font-mono text-[11px] text-square-primary transition-colors hover:border-square-primary"
            >
              <span>{pill.label}</span>
              <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-[34px] px-2 font-mono text-[11px] uppercase tracking-wider text-square-secondary underline hover:text-square-primary"
          >
            Clear all
          </button>
        </div>
      ) : null}

      {/* Mobile Left Filter Sheet */}
      <Sheet
        open={mobileFilterSheetOpen}
        onClose={() => setMobileFilterSheetOpen(false)}
        side="left"
        title="Filter Archive"
      >
        <div className="flex min-h-full flex-col justify-between p-5">
          {filterFormContent}
          <div className="sticky bottom-0 -mx-5 -mb-5 mt-6 border-t border-square-primary/15 bg-square-bg px-5 py-4 pb-safe">
            <Button
              variant="default"
              size="md"
              className="w-full"
              onClick={() => setMobileFilterSheetOpen(false)}
            >
              Show{" "}
              {pagination ? `${pagination.total_items} Pieces` : "Results"}
            </Button>
          </div>
        </div>
      </Sheet>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card/60 p-5">
            {filterFormContent}
          </div>
        </aside>

        <div className="lg:col-span-9">
          {isLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="space-y-3">
                  <Skeleton className="aspect-[4/5] w-full" />
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-10 text-center">
              <Badge variant="outline">Connection Issue</Badge>
              <h3 className="mt-3 font-display text-2xl font-semibold">
                Unable to load archive pieces
              </h3>
              <p className="mt-2 text-sm text-square-secondary">
                The catalogue service did not respond in time. Please try again.
              </p>
              <Button
                variant="default"
                size="sm"
                className="mt-5"
                onClick={() => refetch()}
              >
                Retry Loading
              </Button>
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-10 text-center">
              <h3 className="font-display text-2xl font-semibold">
                No matching pieces found
              </h3>
              <p className="mt-2 text-sm text-square-secondary">
                Try clearing filters or broadening your search query.
              </p>
              <Button
                variant="default"
                size="sm"
                className="mt-5"
                onClick={clearFilters}
              >
                Clear All Filters
              </Button>
            </div>
          ) : (
            <>
              <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-3">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={mapApiProductToCard(product)}
                  />
                ))}
              </div>

              {pagination && pagination.total_pages > 1 ? (
                <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-square-primary/12 pt-6">
                  <span className="font-mono text-xs text-square-secondary">
                    Page {pagination.page} of {pagination.total_pages} (
                    {pagination.total_items} items)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagination.page <= 1}
                      onClick={() => updateFilter("page", pagination.page - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagination.page >= pagination.total_pages}
                      onClick={() => updateFilter("page", pagination.page + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="h-12 w-64" />
        </div>
      }
    >
      <ShopContent />
    </Suspense>
  );
}
