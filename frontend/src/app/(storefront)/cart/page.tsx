"use client";

import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { SectionHeader } from "@/components/storefront/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useApplyDiscount,
  useCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from "@/hooks/useCart";
import { applyCartDiscount } from "@/lib/api/cart";
import { cn, formatINR } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import type { DiscountPreview } from "@/types/catalogue";

const FREE_SHIPPING_THRESHOLD = 199900;
const STANDARD_SHIPPING = 9900;

export default function CartPage() {
  const { data: liveCart, isLoading, isError: cartError } = useCart();
  const updateMutation = useUpdateCartItem();
  const removeMutation = useRemoveCartItem();
  const discountMutation = useApplyDiscount();

  const guestToken = useCartStore((s) => s.guestToken);
  const previewItems = useCartStore((s) => s.items);
  const updatePreviewQty = useCartStore((s) => s.updatePreviewQuantity);
  const removePreviewItem = useCartStore((s) => s.removePreviewItem);

  const [promoCode, setPromoCode] = useState("");
  const [appliedDiscount, setAppliedDiscount] =
    useState<DiscountPreview | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const usePreviewFallback =
    Boolean(cartError) ||
    !liveCart ||
    (liveCart.items.length === 0 && previewItems.length > 0);
  const usingLiveCart = !usePreviewFallback;
  const mutating = updateMutation.isPending || removeMutation.isPending;

  const items = usingLiveCart
    ? liveCart.items.map((item) => ({
        id: item.id,
        slug: item.product_slug,
        title: item.product_title,
        variantLabel: `${item.color_name} · ${item.size}`,
        sku: item.sku,
        colorHex: item.color_hex,
        imageUrl: item.image_url,
        itemType: item.item_type,
        unitPricePaise: item.unit_price_paise,
        quantity: item.quantity,
        maxQuantity: Math.min(50, Math.max(1, item.available_quantity || 50)),
      }))
    : previewItems.map((item) => ({
        id: item.id,
        slug: "shop",
        title: item.title,
        variantLabel: item.variantLabel,
        sku: "PREVIEW",
        colorHex: item.colorHex,
        imageUrl: item.imageUrl ?? null,
        itemType: item.itemType,
        unitPricePaise: item.unitPricePaise,
        quantity: item.quantity,
        maxQuantity: 50,
      }));

  const subtotalPaise = usingLiveCart
    ? liveCart.subtotal_paise
    : previewItems.reduce(
        (sum, item) => sum + item.unitPricePaise * item.quantity,
        0
      );

  useEffect(() => {
    if (!appliedDiscount || !usingLiveCart || subtotalPaise <= 0) {
      if (subtotalPaise <= 0) setAppliedDiscount(null);
      return;
    }
    if (appliedDiscount.subtotal_paise === subtotalPaise) return;

    let cancelled = false;
    applyCartDiscount(appliedDiscount.code, guestToken)
      .then((res) => {
        if (!cancelled) {
          setAppliedDiscount(res);
          setPromoError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setAppliedDiscount(null);
          setPromoError(err.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appliedDiscount, guestToken, subtotalPaise, usingLiveCart]);

  const discountPaise = appliedDiscount?.discount_paise ?? 0;
  const afterDiscount = Math.max(0, subtotalPaise - discountPaise);
  const shippingPaise =
    afterDiscount >= FREE_SHIPPING_THRESHOLD || subtotalPaise === 0
      ? 0
      : STANDARD_SHIPPING;
  const estimatedTotalPaise = afterDiscount + shippingPaise;
  const remainingForFreeShipping = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD - afterDiscount
  );
  const shippingProgressPct = Math.min(
    100,
    Math.round((afterDiscount / FREE_SHIPPING_THRESHOLD) * 100)
  );

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError(null);
    if (!promoCode.trim()) return;
    if (!usingLiveCart) {
      setPromoError("Connect to live bag before validating promo codes.");
      return;
    }
    discountMutation.mutate(promoCode.trim(), {
      onSuccess: (res) => setAppliedDiscount(res),
      onError: (err: Error) => {
        setAppliedDiscount(null);
        setPromoError(err.message);
      },
    });
  };

  const checkoutHref = appliedDiscount
    ? `/checkout?code=${encodeURIComponent(appliedDiscount.code)}`
    : "/checkout";

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 sm:pt-12 lg:px-8 lg:pb-12">
      <SectionHeader
        eyebrow="Shopping Bag"
        title="Your Bag"
        actionLabel="Continue Shopping"
        actionHref="/shop"
      />

      {isLoading && !previewItems.length ? (
        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <Skeleton className="h-64 lg:col-span-8" />
          <Skeleton className="h-64 lg:col-span-4" />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-12 rounded-[2px] border border-square-primary/12 bg-square-card p-10 text-center sm:p-12">
          <ShoppingBag className="mx-auto h-10 w-10 text-square-secondary" />
          <h2 className="mt-4 font-display text-2xl font-bold">
            Nothing in your bag yet
          </h2>
          <p className="mt-2 text-sm text-square-secondary">
            Explore ready-made streetwear drops or customize your own garment.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/shop"
              className={buttonVariants({ variant: "default" })}
            >
              Browse Drops
            </Link>
            <Link
              href="/customize"
              className={buttonVariants({ variant: "accent" })}
            >
              Open Custom Studio
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-4 lg:col-span-8">
              {usePreviewFallback && previewItems.length > 0 ? (
                <div className="rounded-[2px] border border-square-primary/15 bg-square-card px-4 py-3 font-mono text-xs text-square-secondary">
                  Quick-added preview items. Open a product page to verify live
                  stock before checkout.
                </div>
              ) : null}

              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-[2px] border border-square-primary/12 bg-square-card/60 p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="flex items-center gap-4">
                    {item.imageUrl ? (
                      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-[2px] border border-square-primary/10 bg-square-bg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        className="flex h-24 w-20 shrink-0 items-center justify-center rounded-[2px] border border-square-primary/10"
                        style={{ backgroundColor: item.colorHex }}
                      >
                        <span className="font-mono text-xs font-bold text-white mix-blend-difference">
                          SQ
                        </span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={
                            item.slug === "shop"
                              ? "/shop"
                              : `/products/${item.slug}`
                          }
                          className="font-display text-base font-semibold hover:underline sm:text-lg"
                        >
                          {item.title}
                        </Link>
                        {item.itemType === "custom_print" ? (
                          <Badge variant="accent">Custom Print</Badge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-sm text-square-secondary">
                        {item.variantLabel}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-square-secondary/80">
                        SKU: {item.sku}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end sm:gap-5">
                    <div className="flex items-center rounded-[2px] border border-square-primary/15 bg-square-bg">
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => {
                          const nextQty = item.quantity - 1;
                          if (nextQty <= 0) {
                            if (usingLiveCart) removeMutation.mutate(item.id);
                            else removePreviewItem(item.id);
                            return;
                          }
                          if (usingLiveCart) {
                            updateMutation.mutate({
                              itemId: item.id,
                              quantity: nextQty,
                            });
                          } else {
                            updatePreviewQty(item.id, nextQty);
                          }
                        }}
                        aria-label="Decrease quantity"
                        className="inline-flex h-10 w-10 items-center justify-center hover:bg-square-card disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-7 text-center font-mono text-sm font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={mutating || item.quantity >= item.maxQuantity}
                        onClick={() =>
                          usingLiveCart
                            ? updateMutation.mutate({
                                itemId: item.id,
                                quantity: item.quantity + 1,
                              })
                            : updatePreviewQty(item.id, item.quantity + 1)
                        }
                        aria-label="Increase quantity"
                        className="inline-flex h-10 w-10 items-center justify-center hover:bg-square-card disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="min-w-20 text-right font-mono text-base font-semibold tabular-nums">
                      {formatINR(item.unitPricePaise * item.quantity)}
                    </span>

                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() =>
                        usingLiveCart
                          ? removeMutation.mutate(item.id)
                          : removePreviewItem(item.id)
                      }
                      aria-label={`Remove ${item.title}`}
                      className="inline-flex h-10 w-10 items-center justify-center text-square-secondary hover:text-red-600 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <aside className="lg:col-span-4">
              <div className="sticky top-24 space-y-5 rounded-[2px] border border-square-primary/15 bg-square-card p-5 sm:p-6">
                <h2 className="font-display text-2xl font-bold">
                  Order Summary
                </h2>

                {/* Free Shipping Progress */}
                <div className="space-y-2 border border-square-primary/12 bg-square-bg p-3">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-square-primary">
                    <Truck className="h-3.5 w-3.5 shrink-0" />
                    {remainingForFreeShipping === 0 ? (
                      <span className="font-semibold">
                        Free Express Shipping Unlocked
                      </span>
                    ) : (
                      <span>
                        Add{" "}
                        <strong className="tabular-nums">
                          {formatINR(remainingForFreeShipping)}
                        </strong>{" "}
                        for Free Shipping
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 w-full overflow-hidden bg-square-card">
                    <div
                      className="h-full bg-square-accent transition-all duration-500"
                      style={{ width: `${shippingProgressPct}%` }}
                    />
                  </div>
                </div>

                <form onSubmit={handleApplyPromo} className="space-y-2">
                  <label
                    htmlFor="cart-promo-code"
                    className="font-mono text-xs uppercase tracking-wider text-square-secondary"
                  >
                    Promo Code
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="cart-promo-code"
                      value={promoCode}
                      onChange={(e) =>
                        setPromoCode(e.target.value.toUpperCase())
                      }
                      placeholder="e.g. CAMPUS20"
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={discountMutation.isPending}
                    >
                      <Tag className="h-4 w-4" />
                      Apply
                    </Button>
                  </div>
                  {promoError ? (
                    <p className="text-xs text-red-700" role="alert">
                      {promoError}
                    </p>
                  ) : null}
                  {appliedDiscount ? (
                    <div className="flex items-center justify-between border border-square-primary/20 bg-square-bg px-3 py-2 font-mono text-xs text-square-primary">
                      <span>
                        {appliedDiscount.code} (−
                        {formatINR(appliedDiscount.discount_paise)})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedDiscount(null);
                          setPromoCode("");
                        }}
                        aria-label="Remove promo code"
                        className="inline-flex h-7 w-7 items-center justify-center text-square-secondary hover:text-square-primary"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : null}
                </form>

                <div className="space-y-3 border-t border-square-primary/12 pt-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-square-secondary">Subtotal</span>
                    <span className="font-mono font-medium tabular-nums">
                      {formatINR(subtotalPaise)}
                    </span>
                  </div>
                  {discountPaise > 0 ? (
                    <div className="flex justify-between text-square-primary">
                      <span>Promo Discount</span>
                      <span className="font-mono font-semibold tabular-nums">
                        −{formatINR(discountPaise)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span className="text-square-secondary">
                      Est. Express Shipping
                    </span>
                    <span className="font-mono font-medium tabular-nums">
                      {shippingPaise === 0 ? "FREE" : formatINR(shippingPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-square-primary/12 pt-3 text-base font-bold">
                    <span>Estimated Total</span>
                    <span className="font-mono text-xl tabular-nums">
                      {formatINR(estimatedTotalPaise)}
                    </span>
                  </div>
                </div>

                <Link
                  href={checkoutHref}
                  className={cn(
                    buttonVariants({ variant: "accent", size: "lg" }),
                    "w-full"
                  )}
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </aside>
          </div>

          {/* Sticky Mobile Checkout Bar */}
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-square-primary/15 bg-square-bg/95 px-4 py-3 backdrop-blur-md pb-safe lg:hidden">
            <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
              <div>
                <span className="block font-mono text-[10px] uppercase tracking-wider text-square-secondary">
                  Est. Total ({items.reduce((s, i) => s + i.quantity, 0)} items)
                </span>
                <span className="font-mono text-base font-bold tabular-nums">
                  {formatINR(estimatedTotalPaise)}
                </span>
              </div>
              <Link
                href={checkoutHref}
                className={buttonVariants({ variant: "accent", size: "md" })}
              >
                <span>Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
