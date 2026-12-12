"use client";

import { useEffect, useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAdminOrders,
  useUpdateAdminOrderStatus,
} from "@/hooks/useAdmin";
import { formatINR } from "@/lib/utils";

const ORDER_STATUSES = [
  "confirmed",
  "in_print_queue",
  "printing",
  "quality_check",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
];

export default function AdminOrdersPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [page, setPage] = useState(1);
  const [trackingInputs, setTrackingInputs] = useState<
    Record<string, { courier: string; awb: string; status: string }>
  >({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const {
    data: ordersRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminOrders({
    status: statusFilter || undefined,
    q: debouncedQ || undefined,
    page,
  });
  const updateStatus = useUpdateAdminOrderStatus();

  const orders = ordersRes?.data ?? [];
  const pagination = ordersRes?.meta?.pagination;

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
          Fulfillment &amp; Print Pipeline
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Order Management
        </h1>
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          aria-label="Search orders by reference or email"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search order number or email..."
          className="w-full sm:max-w-xs"
        />
        <div className="w-full sm:w-52">
          <NativeSelect
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="pending_payment">pending_payment</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
            <option value="refunded">refunded</option>
          </NativeSelect>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load orders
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
      ) : orders.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-sm text-square-secondary">
          No orders matched the current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isTerminal =
              order.order_status === "refunded" ||
              order.order_status === "cancelled";
            const availableStatuses =
              order.order_status === "pending_payment"
                ? ["cancelled"]
                : ORDER_STATUSES;
            const defaultStatus = availableStatuses.includes(order.order_status)
              ? order.order_status
              : availableStatuses[0] ?? "cancelled";

            const draft = trackingInputs[order.order_number] ?? {
              courier: order.courier_name ?? "",
              awb: order.tracking_number ?? "",
              status: defaultStatus,
            };

            return (
              <div
                key={order.id}
                className="space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block break-words font-mono text-xs text-square-secondary">
                      {new Date(order.created_at).toLocaleString("en-IN")} ·{" "}
                      {order.guest_email ?? "Member"}
                    </span>
                    <h2 className="break-all font-display text-lg font-bold">
                      {order.order_number} · {formatINR(order.total_paise)}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={order.order_status} />
                    <Badge variant="outline">
                      {order.payment_status.toUpperCase()}
                    </Badge>
                  </div>
                </div>

                {isTerminal ? (
                  <p className="font-mono text-xs text-square-secondary">
                    Closed order — further pipeline transitions disabled.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <NativeSelect
                      selectSize="sm"
                      aria-label={`Status for ${order.order_number}`}
                      value={draft.status}
                      onChange={(e) =>
                        setTrackingInputs({
                          ...trackingInputs,
                          [order.order_number]: {
                            ...draft,
                            status: e.target.value,
                          },
                        })
                      }
                      className="h-10 text-xs"
                    >
                      {availableStatuses.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </NativeSelect>
                    <Input
                      aria-label={`Courier for ${order.order_number}`}
                      value={draft.courier}
                      onChange={(e) =>
                        setTrackingInputs({
                          ...trackingInputs,
                          [order.order_number]: {
                            ...draft,
                            courier: e.target.value,
                          },
                        })
                      }
                      placeholder="Courier (e.g. Bluedart)"
                      className="h-10 text-xs"
                    />
                    <Input
                      aria-label={`Tracking AWB for ${order.order_number}`}
                      value={draft.awb}
                      onChange={(e) =>
                        setTrackingInputs({
                          ...trackingInputs,
                          [order.order_number]: {
                            ...draft,
                            awb: e.target.value,
                          },
                        })
                      }
                      placeholder="Tracking AWB"
                      className="h-10 text-xs"
                    />
                    <Button
                      variant="default"
                      size="sm"
                      className="h-10"
                      disabled={updateStatus.isPending}
                      onClick={() =>
                        updateStatus.mutate({
                          orderNumber: order.order_number,
                          payload: {
                            order_status: draft.status,
                            courier_name: draft.courier.trim() || undefined,
                            tracking_number: draft.awb.trim() || undefined,
                          },
                        })
                      }
                    >
                      Update Order
                    </Button>
                  </div>
                )}
              </div>
            );
          })}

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
