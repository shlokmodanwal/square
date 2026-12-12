"use client";

import { ArrowLeft, CheckCircle2, Copy, Truck } from "lucide-react";
import Link from "next/link";
import { use, useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCancelOrder, useOrderDetail } from "@/hooks/useOrders";
import { formatINR } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

export default function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const { data: order, isLoading, isError, refetch } = useOrderDetail(orderNumber);
  const cancelMutation = useCancelOrder();
  const addToast = useUiStore((s) => s.addToast);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (isLoading) {
    return <Skeleton className="h-80" />;
  }

  if (isError || !order) {
    return (
      <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
        <p className="font-display text-xl font-semibold">
          {isError ? "Could not load order" : "Order not found"}
        </p>
        <div className="mt-4 flex justify-center gap-3">
          {isError ? (
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          ) : null}
          <Link
            href="/account/orders"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  const canCancel =
    order.order_status === "pending_payment" ||
    order.order_status === "confirmed";

  const copyTrackingNumber = () => {
    if (!order.tracking_number || typeof navigator === "undefined") return;
    navigator.clipboard?.writeText(order.tracking_number);
    addToast({
      title: "Tracking number copied",
      description: order.tracking_number,
      tone: "accent",
    });
  };

  return (
    <div className="space-y-6">
      <Link
        href="/account/orders"
        className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-square-secondary hover:text-square-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:p-6">
        <div className="min-w-0">
          <span className="font-mono text-xs text-square-secondary">
            Placed {new Date(order.created_at).toLocaleString("en-IN")}
          </span>
          <h1 className="mt-1 break-all font-display text-2xl font-bold sm:text-3xl">
            {order.order_number}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.order_status} />
          <Badge variant="outline">
            Payment: {order.payment_status.toUpperCase()}
          </Badge>
          {canCancel ? (
            confirmCancel ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={cancelMutation.isPending}
                  onClick={() =>
                    cancelMutation.mutate(order.order_number, {
                      onSuccess: () => setConfirmCancel(false),
                    })
                  }
                >
                  {cancelMutation.isPending ? "Cancelling..." : "Confirm Cancel"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={cancelMutation.isPending}
                  onClick={() => setConfirmCancel(false)}
                >
                  Keep Order
                </Button>
              </div>
            ) : (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmCancel(true)}
              >
                Cancel Order
              </Button>
            )
          ) : null}
        </div>
      </div>

      {order.tracking_number ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] bg-square-primary px-5 py-4 text-square-bg">
          <div className="flex min-w-0 items-center gap-3">
            <Truck className="h-5 w-5 shrink-0 text-square-accent" />
            <span className="break-all font-mono text-sm">
              {order.courier_name ?? "Courier"} · AWB: {order.tracking_number}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copyTrackingNumber}
            className="border-square-bg/25 text-square-bg hover:bg-square-bg/10 hover:text-square-bg"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy AWB
          </Button>
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Items</h2>
          {order.items.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 border-b border-square-primary/10 pb-3 text-sm last:border-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {item.product_title_snapshot} × {item.quantity}
                </p>
                <p className="break-all text-xs text-square-secondary">
                  {item.variant_label_snapshot} · {item.sku_snapshot}
                </p>
              </div>
              <span className="shrink-0 font-mono font-semibold tabular-nums">
                {formatINR(item.line_total_paise)}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">
            Summary &amp; Shipping
          </h2>
          <p className="text-sm text-square-secondary">
            {order.shipping_address_snapshot.recipient_name} ·{" "}
            {order.shipping_address_snapshot.phone}
            <br />
            {order.shipping_address_snapshot.line1}
            {order.shipping_address_snapshot.line2
              ? `, ${order.shipping_address_snapshot.line2}`
              : ""}
            , {order.shipping_address_snapshot.city},{" "}
            {order.shipping_address_snapshot.state} —{" "}
            {order.shipping_address_snapshot.postal_code}
          </p>
          <div className="space-y-1.5 border-t border-square-primary/12 pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-square-secondary">Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatINR(order.subtotal_paise)}
              </span>
            </div>
            {order.discount_paise > 0 ? (
              <div className="flex justify-between">
                <span className="text-square-secondary">Discount</span>
                <span className="font-mono tabular-nums">
                  −{formatINR(order.discount_paise)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-square-secondary">Shipping</span>
              <span className="font-mono tabular-nums">
                {order.shipping_paise === 0
                  ? "FREE"
                  : formatINR(order.shipping_paise)}
              </span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Total (incl. {formatINR(order.tax_paise)} GST)</span>
              <span className="font-mono tabular-nums">
                {formatINR(order.total_paise)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {order.status_history && order.status_history.length > 0 ? (
        <div className="space-y-3 rounded-[2px] border border-square-primary/12 bg-square-card/60 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Order Timeline</h2>
          <div className="space-y-2.5">
            {order.status_history.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-3 rounded-[2px] border border-square-primary/10 bg-square-bg p-3.5"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-square-primary" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-xs font-semibold uppercase tracking-wider">
                      {entry.to_status.replaceAll("_", " ")}
                    </span>
                    <span className="font-mono text-[11px] text-square-secondary">
                      {new Date(entry.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  {entry.note ? (
                    <p className="mt-1 text-xs text-square-secondary">
                      {entry.note}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
