"use client";

import {
  Check,
  ChevronDown,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { use, useEffect, useMemo, useRef, useState } from "react";

import {
  mapApiProductToCard,
  ProductCard,
} from "@/components/storefront/ProductCard";
import { SectionHeader } from "@/components/storefront/SectionHeader";
import { SizeGuideSheet } from "@/components/storefront/SizeGuideSheet";
import { TShirtVisual } from "@/components/storefront/TShirtVisual";
import { VariantSelector } from "@/components/storefront/VariantSelector";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/hooks/useAuth";
import { useAddToCart, useCart } from "@/hooks/useCart";
import {
  useCreateProductReview,
  useProduct,
  useProductReviews,
  useRelatedProducts,
} from "@/hooks/useCatalogue";
import { cn, formatINR } from "@/lib/utils";
import type { SizeCode } from "@/types/common";

const SIZE_ORDER: SizeCode[] = ["XS", "S", "M", "L", "XL", "XXL"];

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { data: product, isLoading, isError, refetch } = useProduct(slug);
  const { data: related } = useRelatedProducts(slug);
  const [reviewPage, setReviewPage] = useState(1);
  const { data: reviewsRes, isLoading: loadingReviews } = useProductReviews(
    slug,
    reviewPage
  );
  const createReviewMutation = useCreateProductReview(slug);
  const { data: liveCart } = useCart();
  const { isAuthenticated } = useAuthSession();
  const addToCartMutation = useAddToCart();

  const [selectedColor, setSelectedColor] = useState<string>("");
  const [selectedSize, setSelectedSize] = useState<SizeCode>("L");
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string | null>("fabric");
  const [showStickyBar, setShowStickyBar] = useState(false);

  const purchaseBarRef = useRef<HTMLDivElement>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewBody, setReviewBody] = useState("");

  useEffect(() => {
    const el = purchaseBarRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setShowStickyBar(
            !entry.isIntersecting && entry.boundingClientRect.top < 0
          );
        }
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product]);

  const colorOptions = useMemo(() => {
    if (!product) return [];
    return Array.from(
      new Map(
        product.variants.map((v) => [
          v.color_name,
          { name: v.color_name, hex: v.color_hex },
        ])
      ).values()
    );
  }, [product]);

  const effectiveColor =
    selectedColor && colorOptions.some((c) => c.name === selectedColor)
      ? selectedColor
      : colorOptions[0]?.name || "Obsidian Black";

  const sizeOptions = useMemo(() => {
    if (!product) return [];
    return SIZE_ORDER.map((size) => {
      const match = product.variants.find(
        (v) => v.color_name === effectiveColor && v.size === size
      );
      return {
        size,
        availableQty: match?.available_quantity ?? 0,
      };
    });
  }, [product, effectiveColor]);

  const effectiveSize: SizeCode = useMemo(() => {
    const chosen = sizeOptions.find((s) => s.size === selectedSize);
    if (chosen && chosen.availableQty > 0) return selectedSize;
    const firstInStock = sizeOptions.find((s) => s.availableQty > 0);
    if (firstInStock) return firstInStock.size;
    return selectedSize;
  }, [sizeOptions, selectedSize]);

  const activeVariant = useMemo(() => {
    if (!product) return undefined;
    return (
      product.variants.find(
        (v) => v.color_name === effectiveColor && v.size === effectiveSize
      ) ??
      product.variants.find((v) => v.color_name === effectiveColor) ??
      product.variants[0]
    );
  }, [product, effectiveColor, effectiveSize]);

  const inCartQty = useMemo(() => {
    if (!activeVariant || !liveCart) return 0;
    return liveCart.items
      .filter(
        (item) =>
          item.variant_id === activeVariant.id &&
          item.item_type === "ready_made"
      )
      .reduce((acc, item) => acc + item.quantity, 0);
  }, [activeVariant, liveCart]);

  const remainingStock = Math.max(
    0,
    (activeVariant?.available_quantity ?? 0) - inCartQty
  );
  const maxAddableQty = Math.min(50 - inCartQty, remainingStock);

  useEffect(() => {
    setQty((prev) => {
      if (maxAddableQty <= 0) return 1;
      return Math.min(Math.max(1, prev), maxAddableQty);
    });
  }, [maxAddableQty, activeVariant?.id]);

  useEffect(() => {
    setSelectedImageIdx(0);
  }, [effectiveColor]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <Skeleton className="aspect-[4/5] lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-28 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <Badge variant="outline">Not Found</Badge>
        <h1 className="mt-4 font-display text-3xl font-bold">
          Product unavailable
        </h1>
        <p className="mt-2 text-sm text-square-secondary">
          This piece may have been archived or the backend API is unreachable.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
          <Link href="/shop" className={buttonVariants({ variant: "default" })}>
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  const unitPricePaise =
    activeVariant?.price_override_paise ?? product.base_price_paise;
  const activeColorHex =
    colorOptions.find((c) => c.name === effectiveColor)?.hex ?? "#171717";
  const colorImages = product.images.filter(
    (img) => !img.variant_color || img.variant_color === effectiveColor
  );
  const activeImageObj =
    colorImages[selectedImageIdx] ??
    colorImages[0] ??
    product.images[0] ??
    null;
  const displayImage = activeImageObj?.url ?? null;
  const reviews = reviewsRes?.data ?? [];
  const reviewPagination = reviewsRes?.meta?.pagination;

  const handleAddToBag = () => {
    if (!activeVariant || maxAddableQty <= 0) return;
    addToCartMutation.mutate({
      variant_id: activeVariant.id,
      quantity: Math.min(qty, maxAddableQty),
    });
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createReviewMutation.mutate(
      {
        rating: reviewRating,
        title: reviewTitle.trim() || undefined,
        body: reviewBody.trim() || undefined,
      },
      {
        onSuccess: () => {
          setReviewTitle("");
          setReviewBody("");
          setReviewRating(5);
          setReviewPage(1);
        },
      }
    );
  };

  const fitLabel = `${product.fit_type.charAt(0).toUpperCase()}${product.fit_type.slice(1)} Fit`;

  const accordionItems = [
    {
      id: "fabric",
      title: `01 / ${product.fabric_gsm ?? 260} GSM Combed Cotton & Silhouette`,
      body: "Milled from 100% ring-spun bio-washed combed cotton. Features a high-rib 1.2-inch crew collar, dropped shoulder seam, and clean double-needle coverstitch hems engineered to hold boxed geometry after repeated washes.",
    },
    {
      id: "care",
      title: "02 / Wash & Print Care",
      body: "Machine wash cold inside-out with mild detergent. Avoid bleach, fabric softeners, and high-heat tumble drying. Cool iron on reverse only; never iron directly across graphic or puff print zones.",
    },
    {
      id: "shipping",
      title: "03 / Dispatch & 7-Day Exchanges",
      body: "Ready-made archive pieces dispatch within 24–48 hours with pan-India Razorpay protection. Free express shipping on orders ₹1,999+. Unworn pieces in original tags qualify for 7-day size exchanges.",
    },
  ];

  const isUnavailable =
    !activeVariant ||
    activeVariant.available_quantity <= 0 ||
    maxAddableQty <= 0;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-8 lg:pb-12">
      <div className="mb-5 flex items-center gap-2 font-mono text-xs text-square-secondary">
        <Link href="/shop" className="shrink-0 hover:text-square-primary">
          Shop
        </Link>
        <span>/</span>
        <span className="truncate text-square-primary">{product.title}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Product Visual */}
        <div className="space-y-3 lg:col-span-6">
          <div className="overflow-hidden rounded-[2px] border border-square-primary/12 bg-square-card">
            {displayImage ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={displayImage}
                alt={
                  activeImageObj?.alt_text ??
                  `${product.title} (${effectiveColor})`
                }
                className="aspect-[4/5] w-full object-cover"
              />
            ) : (
              <TShirtVisual
                colorHex={activeColorHex}
                badgeText={
                  product.fabric_gsm ? `${product.fabric_gsm} GSM` : undefined
                }
                className="rounded-none"
              />
            )}
          </div>

          {colorImages.length > 1 ? (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0">
              {colorImages.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={cn(
                    "w-16 shrink-0 overflow-hidden border bg-square-card transition-all sm:w-auto",
                    idx === selectedImageIdx
                      ? "border-square-primary ring-1 ring-square-primary"
                      : "border-square-primary/15 opacity-75 hover:opacity-100"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt_text ?? `${product.title} angle ${idx + 1}`}
                    className="aspect-[4/5] w-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Details & Purchase Controls */}
        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-3 border-b border-square-primary/12 pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" className="capitalize">
                {product.fit_type} Fit
              </Badge>
              {product.fabric_gsm ? (
                <Badge variant="outline">{product.fabric_gsm} GSM</Badge>
              ) : null}
              {product.is_customizable_blank ? (
                <Badge variant="accent">Custom Print Eligible</Badge>
              ) : null}
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
              {product.title}
            </h1>

            <div className="flex items-center gap-3 sm:gap-4">
              <span className="font-mono text-2xl font-bold tabular-nums">
                {formatINR(unitPricePaise)}
              </span>
              {product.compare_at_price_paise ? (
                <span className="font-mono text-base text-square-secondary line-through tabular-nums">
                  {formatINR(product.compare_at_price_paise)}
                </span>
              ) : null}
              <span className="ml-auto inline-flex items-center gap-1 font-mono text-xs text-square-secondary">
                <Star className="h-3.5 w-3.5 fill-square-accent text-square-primary" />
                {Number(product.avg_rating).toFixed(1)} ({product.review_count})
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-square-secondary sm:text-base">
            {product.description}
          </p>

          <VariantSelector
            colors={colorOptions}
            selectedColor={effectiveColor}
            onSelectColor={setSelectedColor}
            sizes={sizeOptions}
            selectedSize={effectiveSize}
            onSelectSize={setSelectedSize}
            fitLabel={fitLabel}
            onOpenSizeGuide={() => setSizeGuideOpen(true)}
          />

          <div ref={purchaseBarRef} className="flex flex-row gap-2.5 sm:gap-3">
            <div className="flex h-12 w-28 shrink-0 items-center justify-between rounded-[2px] border border-square-primary/20 bg-square-bg px-1 sm:w-32">
              <button
                type="button"
                disabled={qty <= 1 || maxAddableQty <= 0}
                onClick={() => setQty(Math.max(1, qty - 1))}
                className="inline-flex h-10 w-8 items-center justify-center text-base font-medium disabled:opacity-35"
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                disabled={maxAddableQty <= 0 || qty >= maxAddableQty}
                onClick={() => setQty(Math.min(maxAddableQty, qty + 1))}
                className="inline-flex h-10 w-8 items-center justify-center text-base font-medium disabled:opacity-35"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <Button
              variant="accent"
              size="lg"
              className="h-12 flex-1 px-4 text-[11px] sm:px-8 sm:text-xs"
              disabled={isUnavailable || addToCartMutation.isPending}
              onClick={handleAddToBag}
            >
              {!activeVariant || activeVariant.available_quantity <= 0
                ? "Out of Stock"
                : maxAddableQty <= 0
                  ? "Max in Bag"
                  : addToCartMutation.isPending
                    ? "Adding..."
                    : `Add to Bag · ${formatINR(unitPricePaise * qty)}`}
            </Button>
          </div>

          {product.is_customizable_blank ? (
            <Link
              href={`/customize?blank=${product.slug}`}
              className="flex items-center justify-between gap-3 rounded-[2px] border border-square-primary/15 bg-square-card p-4 transition-colors hover:border-square-primary"
            >
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5 shrink-0 text-square-primary" />
                <div>
                  <p className="font-display text-sm font-semibold">
                    Customize this blank in the Print Studio
                  </p>
                  <p className="text-xs text-square-secondary">
                    Add your own artwork, typography, or request bulk team rates.
                  </p>
                </div>
              </div>
              <Badge variant="default" className="shrink-0">
                Open Studio
              </Badge>
            </Link>
          ) : null}

          <div className="grid gap-3 rounded-[2px] border border-square-primary/12 bg-square-card/50 p-4 text-xs text-square-secondary sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-square-primary" />
              <span>
                {activeVariant
                  ? `${activeVariant.available_quantity} units ready in stock (${activeVariant.sku})`
                  : "Pre-shrunk combed cotton"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-square-primary" />
              <span>Dispatched within 24–48 hours across India</span>
            </div>
          </div>

          {/* Interactive Spec, Care & Exchange Accordion */}
          <div className="divide-y divide-square-primary/12 border-y border-square-primary/12">
            {accordionItems.map((item) => {
              const isOpen = openAccordion === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenAccordion(isOpen ? null : item.id)
                    }
                    className="flex min-h-[48px] w-full items-center justify-between py-3 text-left font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-square-primary"
                  >
                    <span>{item.title}</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-square-secondary transition-transform duration-200",
                        isOpen && "rotate-180 text-square-primary"
                      )}
                    />
                  </button>
                  {isOpen ? (
                    <p className="pb-4 text-xs leading-relaxed text-square-secondary">
                      {item.body}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 space-y-8 sm:mt-20">
        <SectionHeader
          eyebrow="Community Feedback"
          title={`Customer Reviews (${product.review_count})`}
        />

        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            {isAuthenticated ? (
              <form
                onSubmit={handleReviewSubmit}
                className="space-y-4 rounded-[2px] border border-square-primary/15 bg-square-card/65 p-5"
              >
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em]">
                  Write a Review
                </p>

                <div className="space-y-1.5">
                  <span className="block font-mono text-[11px] uppercase tracking-wider text-square-secondary">
                    Rating
                  </span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={`Rate ${value} out of 5 stars`}
                        aria-pressed={reviewRating === value}
                        onClick={() => setReviewRating(value)}
                        className="inline-flex h-11 w-11 items-center justify-center"
                      >
                        <Star
                          className={cn(
                            "h-5 w-5 transition-colors",
                            value <= reviewRating
                              ? "fill-square-accent text-square-primary"
                              : "text-square-primary/25"
                          )}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rev-title">Headline</Label>
                  <Input
                    id="rev-title"
                    maxLength={140}
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Heavy drape, clean collar..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rev-body">Review Details</Label>
                  <Textarea
                    id="rev-body"
                    rows={3}
                    maxLength={2000}
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder="Share sizing fit, fabric feel, and print quality..."
                  />
                </div>

                <Button
                  type="submit"
                  variant="default"
                  size="sm"
                  className="w-full"
                  disabled={createReviewMutation.isPending}
                >
                  {createReviewMutation.isPending
                    ? "Publishing..."
                    : "Publish Review"}
                </Button>
              </form>
            ) : (
              <div className="rounded-[2px] border border-square-primary/15 bg-square-card/55 p-5">
                <p className="font-display text-base font-semibold">
                  Tried this garment?
                </p>
                <p className="mt-1 text-xs text-square-secondary">
                  Sign in with your SQUARE account to leave a verified rating
                  and fit review.
                </p>
                <Link
                  href={`/login?next=${encodeURIComponent(`/products/${slug}`)}`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "mt-4"
                  )}
                >
                  Sign In to Review
                </Link>
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-8">
            {loadingReviews ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Skeleton className="h-32" />
                <Skeleton className="h-32" />
              </div>
            ) : reviews.length === 0 ? (
              <div className="rounded-[2px] border border-square-primary/12 bg-square-card/40 p-6 text-sm text-square-secondary">
                No reviews yet for this piece.
              </div>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-[2px] border border-square-primary/12 bg-square-card/60 p-5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star
                              key={idx}
                              className="h-3.5 w-3.5 fill-square-primary text-square-primary"
                            />
                          ))}
                        </div>
                        {rev.is_verified_purchase ? (
                          <Badge variant="accent">Verified Buyer</Badge>
                        ) : null}
                      </div>
                      {rev.title ? (
                        <p className="mt-3 font-display text-sm font-semibold">
                          {rev.title}
                        </p>
                      ) : null}
                      {rev.body ? (
                        <p className="mt-1.5 text-xs leading-relaxed text-square-secondary">
                          {rev.body}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>

                {reviewPagination && reviewPagination.total_pages > 1 ? (
                  <div className="flex items-center justify-between border-t border-square-primary/12 pt-4">
                    <span className="font-mono text-xs text-square-secondary">
                      Page {reviewPagination.page} of{" "}
                      {reviewPagination.total_pages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={reviewPagination.page <= 1}
                        onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          reviewPagination.page >= reviewPagination.total_pages
                        }
                        onClick={() => setReviewPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related && related.length > 0 ? (
        <section className="mt-16 space-y-8 sm:mt-20">
          <SectionHeader eyebrow="Pair With" title="Related Drops" />
          <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={mapApiProductToCard(item)} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Sticky Mobile Thumb Action Bar */}
      {showStickyBar ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-square-primary/15 bg-square-bg/95 px-4 py-3 backdrop-blur-md pb-safe lg:hidden">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold">
                {product.title}
              </p>
              <p className="font-mono text-[11px] uppercase tracking-wider text-square-secondary tabular-nums">
                {effectiveColor} · {effectiveSize} ·{" "}
                {formatINR(unitPricePaise * qty)}
              </p>
            </div>
            <Button
              variant="accent"
              size="md"
              className="shrink-0"
              disabled={isUnavailable || addToCartMutation.isPending}
              onClick={handleAddToBag}
            >
              {isUnavailable
                ? "Sold Out"
                : addToCartMutation.isPending
                  ? "Adding..."
                  : "Add to Bag"}
            </Button>
          </div>
        </div>
      ) : null}

      <SizeGuideSheet
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        fitLabel={fitLabel}
      />
    </div>
  );
}
