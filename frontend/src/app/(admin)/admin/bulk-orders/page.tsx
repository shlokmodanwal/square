"use client";

import { useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAdminBulkOrders,
  useIssueBulkQuote,
  useUpdateBulkStatus,
} from "@/hooks/useAdmin";
import { formatINR } from "@/lib/utils";

const BULK_STATUSES = [
  "submitted",
  "under_review",
  "quoted",
  "approved",
  "in_production",
  "quality_check",
  "dispatched",
  "completed",
  "cancelled",
];

export default function AdminBulkOrdersPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const {
    data: bulkRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminBulkOrders(statusFilter || undefined, page);
  const quoteMutation = useIssueBulkQuote();
  const statusMutation = useUpdateBulkStatus();

  const [quoteUnitInputs, setQuoteUnitInputs] = useState<
    Record<string, string>
  >({});

  const orders = bulkRes?.data ?? [];
  const pagination = bulkRes?.meta?.pagination;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
            Campus &amp; Event Desk
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Bulk Order Management
          </h1>
        </div>
        <div className="w-full sm:w-52">
          <NativeSelect
            selectSize="sm"
            aria-label="Filter bulk inquiries by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {BULK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load bulk orders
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
          No bulk inquiries matched the current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((req) => {
            const rawInput = quoteUnitInputs[req.request_number] ?? "899";
            const unitRs = Math.max(0, Number(rawInput) || 0);
            const validQuotePrice = unitRs >= 100;
            const sizeEntries = Object.entries(req.size_breakdown_json ?? {});

            return (
              <div
                key={req.id}
                className="space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block break-words font-mono text-xs text-square-secondary">
                      {req.request_number} · {req.contact_email} ·{" "}
                      {req.contact_phone}
                    </span>
                    <h2 className="mt-0.5 font-display text-xl font-bold">
                      {req.organization_name} ({req.total_quantity} pcs)
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {sizeEntries.map(([sz, qty]) => (
                        <span
                          key={sz}
                          className="rounded-[2px] border border-square-primary/15 bg-square-bg px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums"
                        >
                          {sz}: {String(qty)}
                        </span>
                      ))}
                      {req.target_delivery_date ? (
                        <span className="ml-1 font-mono text-[11px] text-square-secondary">
                          Target: {req.target_delivery_date}
                        </span>
                      ) : null}
                    </div>

                    {req.notes ? (
                      <p className="mt-2 text-xs text-square-secondary">
                        Notes: {req.notes}
                      </p>
                    ) : null}
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                {req.quotes && req.quotes.length > 0 ? (
                  <div className="space-y-1.5 rounded-[2px] bg-square-bg p-3 text-xs">
                    {req.quotes.map((q) => (
                      <div
                        key={q.id}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="font-mono">
                          Quote v{q.version} · {formatINR(q.unit_price_paise)}
                          /pc · Total {formatINR(q.total_paise)}
                        </span>
                        <Badge variant="outline">{q.status.toUpperCase()}</Badge>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3 border-t border-square-primary/10 pt-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs">Unit ₹</span>
                    <Input
                      aria-label={`Unit rupees quote for ${req.request_number}`}
                      type="number"
                      min={100}
                      value={rawInput}
                      onChange={(e) =>
                        setQuoteUnitInputs({
                          ...quoteUnitInputs,
                          [req.request_number]: e.target.value,
                        })
                      }
                      className="h-9 w-24 text-xs tabular-nums"
                    />
                  </div>
                  <Button
                    variant="accent"
                    size="sm"
                    disabled={quoteMutation.isPending || !validQuotePrice}
                    onClick={() =>
                      quoteMutation.mutate({
                        requestNumber: req.request_number,
                        payload: {
                          unit_price_paise: Math.round(unitRs * 100),
                          setup_fee_paise: 0,
                          valid_days: 14,
                        },
                      })
                    }
                  >
                    Issue Quote (
                    {formatINR(Math.round(unitRs * 100) * req.total_quantity)})
                  </Button>

                  <div className="w-full sm:ml-auto sm:w-52">
                    <NativeSelect
                      selectSize="sm"
                      aria-label={`Update status for ${req.request_number}`}
                      value=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        statusMutation.mutate({
                          requestNumber: req.request_number,
                          payload: { status: e.target.value },
                        });
                      }}
                      className="text-xs"
                    >
                      <option value="">Advance Production...</option>
                      <option value="under_review">under_review</option>
                      <option value="in_production">in_production</option>
                      <option value="quality_check">quality_check</option>
                      <option value="dispatched">dispatched</option>
                      <option value="completed">completed</option>
                      <option value="cancelled">cancelled</option>
                    </NativeSelect>
                  </div>
                </div>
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
