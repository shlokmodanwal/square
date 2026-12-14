"use client";

import { ExternalLink, Palette, Send, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAddToCart } from "@/hooks/useCart";
import {
  useMyCustomDesigns,
  useSubmitCustomDesign,
} from "@/hooks/useCustomStudio";
import { formatINR, sanitizeCloudinaryImageUrl } from "@/lib/utils";

export default function AccountDesignsPage() {
  const [page, setPage] = useState(1);
  const [activeDesignId, setActiveDesignId] = useState<string | null>(null);

  const {
    data: designsRes,
    isLoading,
    isError,
    refetch,
  } = useMyCustomDesigns(page);
  const submitMutation = useSubmitCustomDesign();
  const addToCartMutation = useAddToCart();

  const designs = designsRes?.data ?? [];
  const pagination = designsRes?.meta?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
            Print Studio
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Saved Custom Designs
          </h1>
        </div>
        <Link
          href="/customize"
          className={buttonVariants({ variant: "accent", size: "sm" })}
        >
          New Custom Design
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center text-sm text-square-secondary">
          <p>Could not load your saved custom designs.</p>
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
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-10 text-center">
          <Palette className="mx-auto h-8 w-8 text-square-secondary" />
          <h2 className="mt-3 font-display text-xl font-semibold">
            No saved designs yet
          </h2>
          <p className="mt-1.5 text-sm text-square-secondary">
            Create and save your custom T-shirt layouts in the studio to track
            designer QA approval and reorder anytime.
          </p>
          <Link
            href="/customize"
            className={`${buttonVariants({ variant: "accent", size: "sm" })} mt-6`}
          >
            Launch Custom Studio
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            {designs.map((design) => {
              const lastFeedback =
                design.approvals[design.approvals.length - 1]?.feedback;
              const canSubmit =
                design.approval_status === "draft" ||
                design.approval_status === "changes_requested";
              const canAddToBag = design.approval_status !== "rejected";
              const layers = design.design_spec_json?.layers ?? [];
              const firstArtwork = layers.find(
                (l) =>
                  l.layer_type === "artwork" &&
                  Boolean(sanitizeCloudinaryImageUrl(l.asset_url))
              );
              const safeArtworkUrl = sanitizeCloudinaryImageUrl(
                firstArtwork?.asset_url
              );
              const firstText = layers.find(
                (l) => l.layer_type === "text" && l.text
              );
              const rowBusy =
                activeDesignId === design.id &&
                (submitMutation.isPending || addToCartMutation.isPending);

              return (
                <div
                  key={design.id}
                  className="flex flex-col justify-between space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={design.approval_status} />
                      <Badge variant="outline">{design.print_method}</Badge>
                    </div>

                    <div className="flex items-center gap-4">
                      {safeArtworkUrl ? (
                        <div className="h-16 w-16 shrink-0 overflow-hidden border border-square-primary/15 bg-square-bg">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={safeArtworkUrl}
                            alt={design.title}
                            className="h-full w-full object-contain p-1"
                          />
                        </div>
                      ) : null}

                      <div className="min-w-0">
                        <h2 className="truncate font-display text-lg font-bold">
                          {design.title}
                        </h2>
                        <p className="font-mono text-sm font-semibold tabular-nums">
                          {formatINR(design.calculated_unit_price_paise)} / unit
                        </p>
                        {firstText?.text ? (
                          <p className="mt-0.5 truncate font-mono text-[11px] text-square-secondary">
                            Mark: &ldquo;{firstText.text}&rdquo;
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {lastFeedback ? (
                      <p className="rounded-[2px] border border-square-primary/10 bg-square-bg px-3 py-2 text-xs text-square-secondary">
                        <strong>QA Note:</strong> {lastFeedback}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-square-primary/10 pt-3">
                    {canSubmit ? (
                      <Button
                        variant="default"
                        size="sm"
                        disabled={rowBusy}
                        onClick={() => {
                          setActiveDesignId(design.id);
                          submitMutation.mutate(design.id, {
                            onSettled: () => setActiveDesignId(null),
                          });
                        }}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Submit for QA
                      </Button>
                    ) : null}
                    {canAddToBag ? (
                      <Button
                        variant="accent"
                        size="sm"
                        disabled={rowBusy}
                        onClick={() => {
                          setActiveDesignId(design.id);
                          addToCartMutation.mutate(
                            {
                              item_type: "custom_print",
                              variant_id: design.blank_variant_id,
                              custom_design_id: design.id,
                              quantity: 1,
                            },
                            {
                              onSettled: () => setActiveDesignId(null),
                            }
                          );
                        }}
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Add to Bag
                      </Button>
                    ) : null}
                    <Link
                      href="/customize"
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open in Studio
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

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
