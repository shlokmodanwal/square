"use client";

import { Check, MessageSquareWarning, X } from "lucide-react";
import { useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDesignReviewQueue,
  useReviewCustomDesign,
} from "@/hooks/useAdmin";
import { formatINR, sanitizeCloudinaryImageUrl } from "@/lib/utils";

export default function AdminCustomDesignsPage() {
  const [statusFilter, setStatusFilter] = useState("pending_review");
  const [page, setPage] = useState(1);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});

  const {
    data: queueRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useDesignReviewQueue(statusFilter, page);
  const reviewMutation = useReviewCustomDesign();

  const designs = queueRes?.data ?? [];
  const pagination = queueRes?.meta?.pagination;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
            Printability QA
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Custom Design Approval Queue
          </h1>
        </div>
        <div className="w-full sm:w-52">
          <NativeSelect
            selectSize="sm"
            aria-label="Filter designs by QA status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="pending_review">Pending Review</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </NativeSelect>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load design QA queue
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
      ) : designs.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-sm text-square-secondary">
          No custom designs in {statusFilter.replace("_", " ")} queue.
        </div>
      ) : (
        <div className="space-y-4">
          {designs.map((design) => {
            const feedback = feedbackMap[design.id] ?? "";
            const layers = design.design_spec_json?.layers ?? [];
            const artworkLayers = layers.filter(
              (l) =>
                l.layer_type === "artwork" &&
                Boolean(sanitizeCloudinaryImageUrl(l.asset_url))
            );
            const isReviewable =
              design.approval_status === "pending_review" ||
              design.approval_status === "changes_requested";

            return (
              <div
                key={design.id}
                className="space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={design.approval_status} />
                      <Badge variant="outline">{design.print_method}</Badge>
                    </div>
                    <h2 className="mt-2 font-display text-xl font-bold">
                      {design.title}
                    </h2>
                    <p className="font-mono text-xs text-square-secondary tabular-nums">
                      Unit Price: {formatINR(design.calculated_unit_price_paise)}{" "}
                      · {layers.length} layer(s)
                    </p>
                  </div>
                </div>

                {artworkLayers.length > 0 || (design.assets?.length ?? 0) > 0 ? (
                  <div className="flex flex-wrap items-center gap-4 rounded-[2px] border border-square-primary/12 bg-square-bg p-4">
                    {artworkLayers.map((layer) => {
                      const safeUrl = sanitizeCloudinaryImageUrl(layer.asset_url);
                      if (!safeUrl) return null;
                      return (
                      <div
                        key={layer.id}
                        className="flex items-center gap-3"
                      >
                        <div className="h-20 w-20 shrink-0 overflow-hidden border border-square-primary/15 bg-square-card">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={safeUrl}
                            alt={`${design.title} ${layer.side} artwork`}
                            className="h-full w-full object-contain p-1"
                          />
                        </div>
                        <div className="font-mono text-[11px] text-square-secondary">
                          <p className="font-semibold uppercase text-square-primary">
                            {layer.side} artwork
                          </p>
                          <p>
                            pos ({layer.x_percent}%, {layer.y_percent}%) ·{" "}
                            {layer.scale}×
                          </p>
                        </div>
                      </div>
                      );
                    })}
                    {design.assets?.map((asset) => (
                      <div
                        key={asset.id}
                        className="font-mono text-[11px] text-square-secondary"
                      >
                        <p>
                          {asset.width_px}×{asset.height_px}px
                          {asset.dpi ? ` · ${asset.dpi} DPI` : ""} ·{" "}
                          {Math.round(asset.file_size_bytes / 1024)} KB
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="grid gap-2 rounded-[2px] bg-square-bg p-4 text-xs">
                  {layers.map((layer) => (
                    <div
                      key={layer.id}
                      className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2"
                    >
                      <span className="shrink-0 font-mono uppercase">
                        [{layer.side}] {layer.layer_type}
                      </span>
                      <span className="min-w-0 break-all text-square-secondary">
                        {layer.layer_type === "text"
                          ? `"${layer.text ?? ""}" (${layer.color_hex ?? ""}, ${layer.font_size_px ?? 14}px)`
                          : layer.asset_url ?? "Asset"}
                      </span>
                    </div>
                  ))}
                </div>

                {isReviewable ? (
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Input
                      aria-label={`QA feedback for ${design.title}`}
                      value={feedback}
                      onChange={(e) =>
                        setFeedbackMap({
                          ...feedbackMap,
                          [design.id]: e.target.value,
                        })
                      }
                      placeholder="QA feedback (e.g. 300 DPI verified / shift logo up 2cm)"
                      className="flex-1"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="accent"
                        size="sm"
                        disabled={reviewMutation.isPending}
                        onClick={() =>
                          reviewMutation.mutate({
                            designId: design.id,
                            payload: {
                              decision: "approved",
                              feedback: feedback || "Approved for print.",
                            },
                          })
                        }
                      >
                        <Check className="h-4 w-4" />
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={reviewMutation.isPending}
                        onClick={() =>
                          reviewMutation.mutate({
                            designId: design.id,
                            payload: {
                              decision: "changes_requested",
                              feedback:
                                feedback || "Please adjust artwork resolution.",
                            },
                          })
                        }
                      >
                        <MessageSquareWarning className="h-4 w-4" />
                        Changes
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={reviewMutation.isPending}
                        onClick={() =>
                          reviewMutation.mutate({
                            designId: design.id,
                            payload: {
                              decision: "rejected",
                              feedback: feedback || "Rejected by QA.",
                            },
                          })
                        }
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </Button>
                    </div>
                  </div>
                ) : design.approvals?.length ? (
                  <p className="font-mono text-xs text-square-secondary">
                    Latest QA decision note:{" "}
                    {design.approvals[design.approvals.length - 1]?.feedback ??
                      "Reviewed"}
                  </p>
                ) : null}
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
