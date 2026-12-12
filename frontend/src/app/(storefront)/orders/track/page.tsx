"use client";

import {
  Check,
  CheckCircle2,
  Copy,
  PackageSearch,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { SectionHeader } from "@/components/storefront/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useAuthSession } from "@/hooks/useAuth";
import { useTrackOrder } from "@/hooks/useOrders";
import { cn, formatINR } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const PIPELINE_STEPS = [
  { key: "confirmed", label: "Confirmed" },
  { key: "in_print_queue", label: "Print Lab" },
  { key: "quality_check", label: "QA Check" },
  { key: "shipped", label: "Dispatched" },
  { key: "delivered", label: "Delivered" },
];

function getStepIndex(orderStatus: string): number {
  switch (orderStatus) {
    case "pending_payment":
      return 0;
    case "confirmed":
      return 0;
    case "in_print_queue":
    case "printing":
      return 1;
    case "quality_check":
    case "packed":
      return 2;
    case "shipped":
      return 3;
    case "delivered":
      return 4;
    default:
      return -1;
  }
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialOrder = searchParams.get("order") ?? "";
  const initialEmail = searchParams.get("email") ?? "";

  const { isAuthenticated } = useAuthSession();
  const addToast = useUiStore((s) => s.addToast);

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [email, setEmail] = useState(initialEmail);
  const [copiedAwb, setCopiedAwb] = useState(false);

  const trackMutation = useTrackOrder();
  const { mutate: trackOrderMutate } = trackMutation;

  useEffect(() => {
    setOrderNumber(initialOrder);
    setEmail(initialEmail);
    if (initialOrder && initialEmail) {
      trackOrderMutate({
        order_number: initialOrder,
        email: initialEmail,
      });
    }
  }, [initialOrder, initialEmail, trackOrderMutate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    trackMutation.mutate({
      order_number: orderNumber.trim(),
      email: email.trim(),
    });
  };

  const order = trackMutation.data;
  const activeStep = order ? getStepIndex(order.order_status) : -1;

  const shipmentLabel =
    order?.order_status === "delivered"
      ? "Delivered"
      : order?.order_status === "cancelled" || order?.order_status === "refunded"
        ? "Closed"
        : "In Transit";

  const handleCopyAwb = async (awb: string) => {
    try {
      await navigator.clipboard.writeText(awb);
      setCopiedAwb(true);
      addToast({ title: "Tracking AWB copied", description: awb, tone: "accent" });
      window.setTimeout(() => setCopiedAwb(false), 2000);
    } catch {
      addToast({ title: "Copy unavailable", tone: "error" });
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          eyebrow="Live Fulfillment"
          title="Track Your Order"
          description="Enter your SQUARE order number and email to check payment, print queue, and courier progress."
        />
      </div>

      {isAuthenticated ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-square-primary/15 bg-square-card/65 px-4 py-3 text-xs">
          <span className="text-square-secondary">
            Signed in as a member — view all orders directly without entering a
            reference number.
          </span>
          <Link
            href="/account/orders"
            className="font-mono font-semibold uppercase tracking-wider text-square-primary underline decoration-square-accent decoration-2 underline-offset-4"
          >
            Go to My Orders →
          </Link>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="mt-6 grid gap-4 rounded-[2px] border border-square-primary/15 bg-square-card p-5 sm:grid-cols-12 sm:items-end sm:p-6"
      >
        <div className="space-y-1.5 sm:col-span-5">
          <Label htmlFor="trk-num">Order Number</Label>
          <Input
            id="trk-num"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="SQ-2026-A1B2C3"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-5">
          <Label htmlFor="trk-email">Email Address</Label>
          <Input
            id="trk-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
          />
        </div>
        <Button
          type="submit"
          variant="default"
          size="md"
          className="sm:col-span-2"
          disabled={trackMutation.isPending}
        >
          <PackageSearch className="h-4 w-4" />
          {trackMutation.isPending ? "..." : "Track"}
        </Button>
      </form>

      {trackMutation.isError ? (
        <div
          role="alert"
          className="mt-6 rounded-[2px] border border-red-300 bg-red-100 p-4 text-sm text-red-900"
        >
          {trackMutation.error.message}
        </div>
      ) : null}

      {!order && !trackMutation.isPending ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card/50 p-4">
            <span className="font-mono text-[10px] uppercase tracking-wider text-square-secondary">
              01 / Reference Format
            </span>
            <p className="mt-1 font-display text-sm font-semibold">
              SQ-YYYY-XXXXXX
            </p>
            <p className="mt-1 text-xs text-square-secondary">
              Included in your checkout receipt email and Account order history.
            </p>
          </div>
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card/50 p-4">
            <span className="font-mono text-[10px] uppercase tracking-wider text-square-secondary">
              02 / Ready-Made Dispatch
            </span>
            <p className="mt-1 font-display text-sm font-semibold">
              24–48 Hours
            </p>
            <p className="mt-1 text-xs text-square-secondary">
              Packed and handed to Bluedart / Delhivery with live AWB updates.
            </p>
          </div>
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card/50 p-4">
            <span className="font-mono text-[10px] uppercase tracking-wider text-square-secondary">
              03 / Custom Print Lab
            </span>
            <p className="mt-1 font-display text-sm font-semibold">
              QA + Print Pipeline
            </p>
            <p className="mt-1 text-xs text-square-secondary">
              Follow every stage from DPI verification to press and dispatch.
            </p>
          </div>
        </div>
      ) : null}

      {order ? (
        <div className="mt-8 space-y-6 rounded-[2px] border border-square-primary/15 bg-square-card/70 p-5 sm:mt-10 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-square-primary/12 pb-5">
            <div>
              <span className="font-mono text-xs text-square-secondary">
                Order Reference
              </span>
              <h2 className="font-display text-2xl font-bold break-all">
                {order.order_number}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={order.order_status} />
              <Badge variant="outline">
                Payment: {order.payment_status.toUpperCase()}
              </Badge>
            </div>
          </div>

          {/* 5-Step Visual Progress Stepper */}
          {activeStep >= 0 ? (
            <div className="overflow-x-auto pb-1">
              <div className="grid min-w-[460px] grid-cols-5 gap-2">
                {PIPELINE_STEPS.map((step, idx) => {
                  const completed = idx <= activeStep;
                  const current = idx === activeStep;
                  return (
                    <div key={step.key} className="space-y-1.5">
                      <div
                        className={cn(
                          "h-1.5 w-full transition-colors",
                          completed ? "bg-square-primary" : "bg-square-primary/15",
                          current && "bg-square-accent ring-1 ring-square-primary"
                        )}
                      />
                      <p
                        className={cn(
                          "font-mono text-[10px] uppercase tracking-wider",
                          completed
                            ? "font-semibold text-square-primary"
                            : "text-square-secondary"
                        )}
                      >
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {order.tracking_number ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] bg-square-primary px-4 py-4 text-square-bg sm:px-5">
              <div className="flex items-center gap-3">
                <Truck className="h-5 w-5 shrink-0 text-square-accent" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-square-bg/70">
                    {order.courier_name ?? "Courier Dispatch"}
                  </p>
                  <p className="font-mono text-sm font-semibold">
                    AWB: {order.tracking_number}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyAwb(order.tracking_number!)}
                  className="inline-flex h-9 items-center gap-1.5 border border-white/25 px-2.5 font-mono text-[11px] uppercase tracking-wider text-square-bg hover:border-square-accent hover:text-square-accent"
                >
                  {copiedAwb ? (
                    <Check className="h-3.5 w-3.5 text-square-accent" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedAwb ? "Copied" : "Copy"}</span>
                </button>
                <Badge variant="accent">{shipmentLabel}</Badge>
              </div>
            </div>
          ) : null}

          <div className="space-y-3">
            <h3 className="font-mono text-xs uppercase tracking-wider text-square-secondary">
              Timeline
            </h3>
            <div className="space-y-3">
              {order.status_history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 rounded-[2px] border border-square-primary/10 bg-square-bg p-4"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-square-primary" />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold uppercase">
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

          <div className="space-y-3 border-t border-square-primary/12 pt-5">
            <h3 className="font-mono text-xs uppercase tracking-wider text-square-secondary">
              Items ({order.items.length})
            </h3>
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {item.product_title_snapshot} × {item.quantity}
                  </p>
                  <p className="text-xs text-square-secondary">
                    {item.variant_label_snapshot} · {item.sku_snapshot}
                  </p>
                </div>
                <span className="shrink-0 font-mono font-semibold tabular-nums">
                  {formatINR(item.line_total_paise)}
                </span>
              </div>
            ))}
            <div className="flex justify-between border-t border-square-primary/12 pt-3 text-base font-bold">
              <span>Total Paid</span>
              <span className="font-mono tabular-nums">
                {formatINR(order.total_paise)}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-4xl px-4 py-12" />}>
      <TrackOrderContent />
    </Suspense>
  );
}
