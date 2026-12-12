"use client";

import {
  AlertTriangle,
  IndianRupee,
  Layers,
  PackageCheck,
  Palette,
  Users,
} from "lucide-react";
import Link from "next/link";

import { StatCard } from "@/components/admin/StatCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminOverview } from "@/hooks/useAdmin";
import { formatINR } from "@/lib/utils";

export default function AdminOverviewPage() {
  const {
    data: overview,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminOverview();

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
          Operations Console
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Executive Overview
        </h1>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-32" />
          ))}
        </div>
      ) : isError || !overview ? (
        <div className="rounded-[2px] border border-square-primary/15 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load analytics overview
          </p>
          <p className="mt-1 text-xs text-square-secondary">
            {error?.message ?? "Ensure you are signed in with an administrator account."}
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="Total Captured Revenue"
              value={formatINR(overview.total_revenue_paise)}
              delta={`AOV: ${formatINR(overview.average_order_value_paise)}`}
              icon={IndianRupee}
              highlight
            />
            <StatCard
              label="Paid Orders"
              value={String(overview.total_orders)}
              delta={`Ready-made: ${formatINR(overview.ready_made_revenue_paise)}`}
              icon={PackageCheck}
            />
            <StatCard
              label="Custom Print Revenue"
              value={formatINR(overview.custom_print_revenue_paise)}
              delta={`${overview.pending_design_reviews} designs awaiting QA`}
              icon={Palette}
            />
            <StatCard
              label="Low-Stock SKUs"
              value={String(overview.low_stock_sku_count)}
              delta="At or below threshold"
              icon={AlertTriangle}
            />
            <StatCard
              label="Active Bulk Requests"
              value={String(overview.open_bulk_requests)}
              delta="In review / quoted / production"
              icon={Layers}
            />
            <StatCard
              label="Registered Customers"
              value={String(overview.total_customers)}
              icon={Users}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Link
              href="/admin/orders"
              className="rounded-[2px] border border-square-primary/12 bg-square-card p-5 transition-colors hover:border-square-primary"
            >
              <p className="font-display text-base font-bold">Order Queue →</p>
              <p className="mt-1 text-xs text-square-secondary">
                Advance print status &amp; assign courier tracking AWB.
              </p>
            </Link>
            <Link
              href="/admin/custom-designs"
              className="rounded-[2px] border border-square-primary/12 bg-square-card p-5 transition-colors hover:border-square-primary"
            >
              <p className="font-display text-base font-bold">
                Design QA ({overview.pending_design_reviews}) →
              </p>
              <p className="mt-1 text-xs text-square-secondary">
                Approve artwork DPI &amp; print placement before production.
              </p>
            </Link>
            <Link
              href="/admin/inventory"
              className="rounded-[2px] border border-square-primary/12 bg-square-card p-5 transition-colors hover:border-square-primary"
            >
              <p className="font-display text-base font-bold">
                Restock Alerts ({overview.low_stock_sku_count}) →
              </p>
              <p className="mt-1 text-xs text-square-secondary">
                Adjust variant stock with immutable ledger tracking.
              </p>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
