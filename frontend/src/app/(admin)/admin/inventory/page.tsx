"use client";

import { History, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAdjustInventory,
  useAdminInventory,
  useInventoryMovements,
} from "@/hooks/useAdmin";

export default function AdminInventoryPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const {
    data: invRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminInventory({
    q: debouncedQ || undefined,
    low_stock_only: lowStockOnly,
    page,
  });
  const adjustMutation = useAdjustInventory();
  const {
    data: movements,
    isLoading: loadingMovements,
    isError: errorMovements,
  } = useInventoryMovements(selectedVariantId);

  const items = invRes?.data ?? [];
  const pagination = invRes?.meta?.pagination;

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
          Stock Control
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          SKU Inventory Ledger
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <Input
          aria-label="Search inventory SKU or product"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search SKU or product..."
          className="w-full sm:max-w-xs"
        />
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-[2px] border border-square-primary/15 bg-square-card px-4 text-xs font-medium">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => {
              setLowStockOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 accent-square-primary"
          />
          <span>Low Stock Alerts Only</span>
        </label>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load inventory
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
      ) : items.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-sm text-square-secondary">
          No inventory SKUs matched the current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Mobile SKU Cards */}
          <div className="space-y-3 md:hidden">
            {items.map((item) => (
              <div
                key={item.variant_id}
                className="space-y-3 rounded-[2px] border border-square-primary/12 bg-square-card p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-square-secondary">
                      {item.sku}
                    </span>
                    <h2 className="truncate font-display text-base font-bold">
                      {item.product_title}
                    </h2>
                    <p className="text-xs text-square-secondary">
                      {item.color_name} · {item.size}
                    </p>
                  </div>
                  <Badge variant={item.is_low_stock ? "accent" : "outline"}>
                    Avail {item.available_quantity}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-[2px] bg-square-bg p-2.5 text-center font-mono text-xs">
                  <div>
                    <span className="block text-[10px] uppercase text-square-secondary">
                      On Hand
                    </span>
                    <strong className="tabular-nums">
                      {item.quantity_on_hand}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-square-secondary">
                      Reserved
                    </span>
                    <strong className="tabular-nums">
                      {item.quantity_reserved}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-square-secondary">
                      Available
                    </span>
                    <strong className="tabular-nums">
                      {item.available_quantity}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={adjustMutation.isPending}
                    onClick={() =>
                      adjustMutation.mutate({
                        variantId: item.variant_id,
                        payload: {
                          delta: 10,
                          reason: "restock",
                          notes: "Quick +10 restock",
                        },
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    10
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={
                      adjustMutation.isPending || item.available_quantity <= 0
                    }
                    onClick={() =>
                      adjustMutation.mutate({
                        variantId: item.variant_id,
                        payload: {
                          delta: -1,
                          reason: "manual_adjustment",
                          notes: "Manual -1 adjustment",
                        },
                      })
                    }
                  >
                    <Minus className="h-3.5 w-3.5" />1
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`View movements for ${item.sku}`}
                    onClick={() => setSelectedVariantId(item.variant_id)}
                  >
                    <History className="h-4 w-4" />
                    Ledger
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Inventory Table */}
          <div className="hidden overflow-x-auto rounded-[2px] border border-square-primary/12 bg-square-card p-5 md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-square-primary/12 font-mono text-xs uppercase text-square-secondary">
                <tr>
                  <th className="py-2.5">SKU</th>
                  <th className="py-2.5">Product</th>
                  <th className="py-2.5 text-right">On Hand</th>
                  <th className="py-2.5 text-right">Reserved</th>
                  <th className="py-2.5 text-right">Available</th>
                  <th className="py-2.5 text-right">Quick Adjust</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.variant_id}
                    className="border-b border-square-primary/10 last:border-0"
                  >
                    <td className="py-3 font-mono text-xs">{item.sku}</td>
                    <td className="py-3">
                      <span className="font-medium">{item.product_title}</span>
                      <span className="ml-2 text-xs text-square-secondary">
                        ({item.color_name} · {item.size})
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums">
                      {item.quantity_on_hand}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums">
                      {item.quantity_reserved}
                    </td>
                    <td className="py-3 text-right">
                      <Badge variant={item.is_low_stock ? "accent" : "outline"}>
                        {item.available_quantity}
                      </Badge>
                    </td>
                    <td className="py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={adjustMutation.isPending}
                          onClick={() =>
                            adjustMutation.mutate({
                              variantId: item.variant_id,
                              payload: {
                                delta: 10,
                                reason: "restock",
                                notes: "Quick +10 restock",
                              },
                            })
                          }
                        >
                          <Plus className="h-3 w-3" />
                          10
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            adjustMutation.isPending ||
                            item.available_quantity <= 0
                          }
                          onClick={() =>
                            adjustMutation.mutate({
                              variantId: item.variant_id,
                              payload: {
                                delta: -1,
                                reason: "manual_adjustment",
                                notes: "Manual -1 adjustment",
                              },
                            })
                          }
                        >
                          <Minus className="h-3 w-3" />1
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`View movements for ${item.sku}`}
                          onClick={() => setSelectedVariantId(item.variant_id)}
                        >
                          <History className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

      {selectedVariantId ? (
        <div className="space-y-3 rounded-[2px] border border-square-primary/15 bg-square-card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">
              Movement Audit Ledger
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedVariantId(null)}
            >
              Close
            </Button>
          </div>
          {loadingMovements ? (
            <Skeleton className="h-24" />
          ) : errorMovements ? (
            <p className="text-xs text-red-700" role="alert">
              Could not load stock movement logs.
            </p>
          ) : !movements || movements.length === 0 ? (
            <p className="text-xs text-square-secondary">
              No movement entries recorded for this variant yet.
            </p>
          ) : (
            movements.map((mv) => (
              <div
                key={mv.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[2px] bg-square-bg px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-bold">
                    {mv.delta > 0 ? `+${mv.delta}` : mv.delta}
                  </span>
                  <span className="ml-2 uppercase text-square-secondary">
                    {mv.reason}
                  </span>
                  {mv.notes ? <span className="ml-2">· {mv.notes}</span> : null}
                </div>
                <span className="font-mono text-square-secondary">
                  {new Date(mv.created_at).toLocaleString("en-IN")}
                </span>
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
