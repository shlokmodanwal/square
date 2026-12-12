"use client";

import { ArrowUpRight, Package } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyOrders } from "@/hooks/useOrders";
import { formatINR } from "@/lib/utils";

export default function AccountOrdersPage() {
  const [page, setPage] = useState(1);
  const { data: ordersRes, isLoading, isError, refetch } = useMyOrders(page);

  const orders = ordersRes?.data ?? [];
  const pagination = ordersRes?.meta?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
            Order History
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Your Orders
          </h1>
        </div>
        <Link
          href="/orders/track"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Public Tracker
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center text-sm text-square-secondary">
          <p>Could not fetch your order history right now.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-10 text-center">
          <Package className="mx-auto h-8 w-8 text-square-secondary" />
          <h2 className="mt-3 font-display text-xl font-semibold">
            No orders placed yet
          </h2>
          <p className="mt-1.5 text-sm text-square-secondary">
            Your ready-made drops and custom printed T-shirt orders will appear
            here once you check out.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/shop"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Explore Shop
            </Link>
            <Link
              href="/customize"
              className={buttonVariants({ variant: "accent", size: "sm" })}
            >
              Open Studio
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/account/orders/${encodeURIComponent(order.order_number)}`}
              className="group block rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 transition-colors hover:border-square-primary"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-square-secondary">
                    {new Date(order.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <h2 className="font-display text-lg font-bold">
                    {order.order_number}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <StatusBadge status={order.order_status} />
                  <Badge variant="outline">
                    {order.payment_status.toUpperCase()}
                  </Badge>
                  <ArrowUpRight className="h-4 w-4 text-square-secondary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-square-primary/10 pt-3 text-sm">
                <span className="text-square-secondary">
                  {order.items.reduce((sum, i) => sum + i.quantity, 0)} item(s)
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatINR(order.total_paise)}
                </span>
              </div>
            </Link>
          ))}

          {pagination && pagination.total_pages > 1 ? (
            <div className="flex justify-end gap-2 pt-2">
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
          ) : null}
        </div>
      )}
    </div>
  );
}
