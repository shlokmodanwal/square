"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAdminProducts,
  useCreateCategory,
  useCreateProduct,
  useUpdateProduct,
} from "@/hooks/useAdmin";
import { useCategories } from "@/hooks/useCatalogue";
import { cn, formatINR } from "@/lib/utils";
import type { FitType, SizeCode } from "@/types/common";

const FITS: FitType[] = ["oversized", "boxy", "regular", "relaxed"];
const SIZES: SizeCode[] = ["XS", "S", "M", "L", "XL", "XXL"];

export default function AdminProductsPage() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const { data: categories } = useCategories();
  const {
    data: productsRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminProducts({
    status: statusFilter,
    page,
    page_size: 20,
  });
  const createCategory = useCreateCategory();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const [showForm, setShowForm] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [form, setForm] = useState({
    category_id: "",
    title: "",
    sku_prefix: "SQ-NEW",
    description: "",
    fabric_gsm: 240,
    fit_type: "oversized" as FitType,
    price_rupees: 1499,
    is_customizable_blank: false,
    variant_size: "L" as SizeCode,
    variant_color: "Obsidian Black",
    variant_hex: "#171717",
    initial_stock: 25,
  });

  const effectiveCatId = form.category_id || categories?.[0]?.id || "";
  const products = productsRes?.data ?? [];
  const pagination = productsRes?.meta?.pagination;

  const handleCreateCategory = () => {
    if (!newCategoryName.trim()) return;
    createCategory.mutate(
      { name: newCategoryName.trim() },
      { onSuccess: () => setNewCategoryName("") }
    );
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveCatId) return;
    createProduct.mutate(
      {
        category_id: effectiveCatId,
        title: form.title.trim(),
        sku_prefix: form.sku_prefix.trim(),
        description: form.description.trim(),
        fabric_gsm: form.fabric_gsm,
        fit_type: form.fit_type,
        base_price_paise: Math.round(form.price_rupees * 100),
        is_customizable_blank: form.is_customizable_blank,
        status: "active",
        variants: [
          {
            sku: `${form.sku_prefix.trim().toUpperCase()}-${form.variant_size}`,
            size: form.variant_size,
            color_name: form.variant_color.trim(),
            color_hex: form.variant_hex,
            initial_stock: Math.max(0, form.initial_stock),
          },
        ],
      },
      {
        onSuccess: () => setShowForm(false),
      }
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
            Catalogue Ops
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Products &amp; Blanks
          </h1>
        </div>
        <Button
          variant="accent"
          size="sm"
          onClick={() => setShowForm(!showForm)}
        >
          <Plus className="h-4 w-4" />
          New Product
        </Button>
      </div>

      {/* Quick Category Creator */}
      <div className="flex flex-wrap items-center gap-3 rounded-[2px] border border-square-primary/12 bg-square-card/60 p-4">
        <Input
          aria-label="New category name"
          value={newCategoryName}
          onChange={(e) => setNewCategoryName(e.target.value)}
          placeholder="New category name (e.g. Oversized Tees)"
          className="min-w-[200px] flex-1 sm:max-w-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={handleCreateCategory}
          disabled={createCategory.isPending}
        >
          Add Category
        </Button>
        <span className="font-mono text-xs text-square-secondary">
          Active categories: {categories?.length ?? 0}
        </span>
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap gap-2">
        {(["all", "active", "draft", "archived"] as const).map((st) => (
          <button
            key={st}
            type="button"
            aria-pressed={statusFilter === st}
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
            className={cn(
              "min-h-[40px] rounded-[2px] px-4 font-mono text-xs uppercase transition-colors",
              statusFilter === st
                ? "bg-square-primary text-square-bg"
                : "border border-square-primary/20 bg-square-bg hover:border-square-primary"
            )}
          >
            {st}
          </button>
        ))}
      </div>

      {showForm ? (
        <form
          onSubmit={handleCreateProduct}
          className="grid gap-4 rounded-[2px] border border-square-primary/15 bg-square-card p-5 sm:grid-cols-2 sm:p-6"
        >
          <div className="space-y-1.5">
            <Label htmlFor="prod-cat">Category</Label>
            <NativeSelect
              id="prod-cat"
              value={effectiveCatId}
              onChange={(e) =>
                setForm({ ...form, category_id: e.target.value })
              }
            >
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-title">Product Title</Label>
            <Input
              id="prod-title"
              required
              minLength={2}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Monolith Heavy Tee"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-sku">SKU Prefix</Label>
            <Input
              id="prod-sku"
              required
              minLength={2}
              value={form.sku_prefix}
              onChange={(e) => setForm({ ...form, sku_prefix: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-price">Price (INR)</Label>
            <Input
              id="prod-price"
              type="number"
              required
              min={99}
              value={form.price_rupees}
              onChange={(e) =>
                setForm({
                  ...form,
                  price_rupees: Math.max(1, Number(e.target.value) || 0),
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-fit">Fit Silhouette</Label>
            <NativeSelect
              id="prod-fit"
              value={form.fit_type}
              onChange={(e) =>
                setForm({ ...form, fit_type: e.target.value as FitType })
              }
              className="capitalize"
            >
              {FITS.map((fit) => (
                <option key={fit} value={fit}>
                  {fit}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-gsm">Fabric GSM (100–600)</Label>
            <Input
              id="prod-gsm"
              type="number"
              min={100}
              max={600}
              value={form.fabric_gsm}
              onChange={(e) =>
                setForm({
                  ...form,
                  fabric_gsm: Number(e.target.value) || 240,
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-vsize">Initial Variant Size / Stock</Label>
            <div className="flex gap-2">
              <div className="w-28 shrink-0">
                <NativeSelect
                  id="prod-vsize"
                  value={form.variant_size}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      variant_size: e.target.value as SizeCode,
                    })
                  }
                  className="font-mono"
                >
                  {SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <Input
                aria-label="Initial stock quantity"
                type="number"
                min={0}
                value={form.initial_stock}
                onChange={(e) =>
                  setForm({
                    ...form,
                    initial_stock: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-vcolor">Initial Colour &amp; Hex</Label>
            <div className="flex gap-2">
              <Input
                id="prod-vcolor"
                required
                value={form.variant_color}
                onChange={(e) =>
                  setForm({ ...form, variant_color: e.target.value })
                }
              />
              <input
                aria-label="Variant color picker"
                type="color"
                value={form.variant_hex}
                onChange={(e) =>
                  setForm({ ...form, variant_hex: e.target.value.toUpperCase() })
                }
                className="h-11 w-14 shrink-0 cursor-pointer rounded-[2px] border border-square-primary/20 bg-square-bg p-1"
              />
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="prod-desc">Description</Label>
            <Textarea
              id="prod-desc"
              required
              minLength={5}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <label className="flex min-h-[40px] items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={form.is_customizable_blank}
              onChange={(e) =>
                setForm({ ...form, is_customizable_blank: e.target.checked })
              }
              className="h-4 w-4 accent-square-primary"
            />
            <span>Available as Custom Studio Blank</span>
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <Button
              type="submit"
              variant="default"
              disabled={createProduct.isPending || !effectiveCatId}
            >
              {createProduct.isPending ? "Saving..." : "Publish Product"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load products
          </p>
          <p className="mt-1 text-xs text-square-secondary">
            {error?.message}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-sm text-square-secondary">
          No products matched status &ldquo;{statusFilter}&rdquo;.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={prod.status} />
                    {prod.is_customizable_blank ? (
                      <Badge variant="accent">Custom Blank</Badge>
                    ) : null}
                    <span className="font-mono text-xs text-square-secondary">
                      {prod.sku_prefix}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-display text-lg font-bold">
                    {prod.title}
                  </h2>
                  <p className="font-mono text-xs text-square-secondary tabular-nums">
                    {formatINR(prod.base_price_paise)} · {prod.variants.length}{" "}
                    variant(s)
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={updateProduct.isPending}
                    onClick={() =>
                      updateProduct.mutate({
                        productId: prod.id,
                        payload: {
                          is_customizable_blank: !prod.is_customizable_blank,
                        },
                      })
                    }
                  >
                    {prod.is_customizable_blank
                      ? "Unmark Blank"
                      : "Mark as Blank"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={updateProduct.isPending}
                    onClick={() =>
                      updateProduct.mutate({
                        productId: prod.id,
                        payload: {
                          status:
                            prod.status === "active" ? "archived" : "active",
                        },
                      })
                    }
                  >
                    {prod.status === "active" ? "Archive" : "Activate"}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {pagination && pagination.total_pages > 1 ? (
            <div className="flex items-center justify-between border-t border-square-primary/12 pt-4">
              <span className="font-mono text-xs text-square-secondary">
                Page {pagination.page} of {pagination.total_pages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.total_pages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
