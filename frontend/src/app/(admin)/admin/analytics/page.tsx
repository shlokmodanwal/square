"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminOverview, useSalesAnalytics } from "@/hooks/useAdmin";
import { cn, formatINR } from "@/lib/utils";

export default function AdminAnalyticsPage() {
  const [granularity, setGranularity] = useState<
    "daily" | "weekly" | "monthly"
  >("daily");
  const { data: overview } = useAdminOverview();
  const {
    data: analytics,
    isLoading,
    isError,
    error,
    refetch,
  } = useSalesAnalytics(granularity);

  const maxRev = Math.max(
    1,
    ...(analytics?.series.map((p) => p.revenue_paise) ?? [1])
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
            Revenue Intelligence
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Sales Analytics
          </h1>
        </div>
        <div className="flex gap-1.5">
          {(["daily", "weekly", "monthly"] as const).map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={granularity === g}
              onClick={() => setGranularity(g)}
              className={cn(
                "min-h-[40px] rounded-[2px] px-4 font-mono text-xs uppercase transition-colors",
                granularity === g
                  ? "bg-square-primary text-square-bg"
                  : "border border-square-primary/20 bg-square-bg hover:border-square-primary"
              )}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {overview ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-5">
            <span className="font-mono text-xs uppercase text-square-secondary">
              Ready-Made Channel
            </span>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">
              {formatINR(overview.ready_made_revenue_paise)}
            </p>
          </div>
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-5">
            <span className="font-mono text-xs uppercase text-square-secondary">
              Custom Printing Channel
            </span>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">
              {formatINR(overview.custom_print_revenue_paise)}
            </p>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError || !analytics ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load sales analytics
          </p>
          <p className="mt-1 text-xs text-square-secondary">
            {error?.message ?? "Analytics endpoint failed to respond."}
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
      ) : (
        <>
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold">
              Revenue Trend ({granularity})
            </h2>
            {analytics.series.length === 0 ? (
              <p className="mt-4 text-sm text-square-secondary">
                No captured orders yet to chart.
              </p>
            ) : (
              <div className="mt-6 space-y-3">
                {analytics.series.map((pt) => (
                  <div key={pt.bucket} className="space-y-1">
                    <div className="flex flex-wrap justify-between gap-2 font-mono text-xs">
                      <span>
                        {pt.bucket} ({pt.order_count} orders)
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatINR(pt.revenue_paise)}
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-[2px] bg-square-bg">
                      <div
                        className="h-full bg-square-accent ring-1 ring-square-primary/20"
                        style={{
                          width: `${Math.max(4, Math.round((pt.revenue_paise / maxRev) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold">Top Selling SKUs</h2>
            {analytics.top_skus.length === 0 ? (
              <p className="mt-3 text-sm text-square-secondary">
                No SKU sales recorded yet.
              </p>
            ) : (
              <>
                {/* Mobile Top SKU Cards */}
                <div className="mt-4 space-y-2.5 md:hidden">
                  {analytics.top_skus.map((sku) => (
                    <div
                      key={sku.sku}
                      className="flex items-center justify-between gap-3 rounded-[2px] border border-square-primary/10 bg-square-bg p-3.5"
                    >
                      <div className="min-w-0">
                        <span className="block font-mono text-[11px] text-square-secondary">
                          {sku.sku}
                        </span>
                        <p className="truncate font-display text-sm font-bold">
                          {sku.product_title}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <p className="text-sm font-bold tabular-nums">
                          {formatINR(sku.revenue_paise)}
                        </p>
                        <p className="text-[11px] text-square-secondary tabular-nums">
                          {sku.units_sold} sold
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="mt-4 hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-square-primary/12 font-mono text-xs uppercase text-square-secondary">
                      <tr>
                        <th className="py-2">SKU</th>
                        <th className="py-2">Product</th>
                        <th className="py-2 text-right">Units</th>
                        <th className="py-2 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.top_skus.map((sku) => (
                        <tr
                          key={sku.sku}
                          className="border-b border-square-primary/10 last:border-0"
                        >
                          <td className="py-3 font-mono text-xs">{sku.sku}</td>
                          <td className="py-3 font-medium">
                            {sku.product_title}
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums">
                            {sku.units_sold}
                          </td>
                          <td className="py-3 text-right font-mono font-semibold tabular-nums">
                            {formatINR(sku.revenue_paise)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
