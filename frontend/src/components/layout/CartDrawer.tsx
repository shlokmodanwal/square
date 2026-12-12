"use client";

import { Minus, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import {
  useCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from "@/hooks/useCart";
import { cn, formatINR } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

const FREE_SHIPPING_THRESHOLD = 199900;

export function CartDrawer() {
  const open = useUiStore((s) => s.cartDrawerOpen);
  const setOpen = useUiStore((s) => s.setCartDrawerOpen);

  const { data: liveCart, isError: cartError } = useCart();
  const updateMutation = useUpdateCartItem();
  const removeMutation = useRemoveCartItem();

  const previewItems = useCartStore((s) => s.items);
  const updatePreviewQty = useCartStore((s) => s.updatePreviewQuantity);
  const removePreviewItem = useCartStore((s) => s.removePreviewItem);

  const usePreviewFallback =
    Boolean(cartError) ||
    !liveCart ||
    (liveCart.items.length === 0 && previewItems.length > 0);
  const usingLiveCart = !usePreviewFallback;
  const mutating = updateMutation.isPending || removeMutation.isPending;

  const displayItems = usingLiveCart
    ? liveCart.items.map((item) => ({
        id: item.id,
        title: item.product_title,
        variantLabel: `${item.color_name} · ${item.size}`,
        colorHex: item.color_hex,
        imageUrl: item.image_url,
        itemType: item.item_type,
        unitPricePaise: item.unit_price_paise,
        quantity: item.quantity,
        maxQuantity: Math.min(50, Math.max(1, item.available_quantity || 50)),
      }))
    : previewItems.map((item) => ({
        ...item,
        maxQuantity: 50,
      }));

  const subtotalPaise = usingLiveCart
    ? liveCart.subtotal_paise
    : previewItems.reduce(
        (sum, item) => sum + item.unitPricePaise * item.quantity,
        0
      );

  const remainingForFreeShipping = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD - subtotalPaise
  );
  const shippingProgressPct = Math.min(
    100,
    Math.round((subtotalPaise / FREE_SHIPPING_THRESHOLD) * 100)
  );

  const handleQty = (id: string, nextQty: number) => {
    if (nextQty <= 0) {
      handleRemove(id);
      return;
    }
    if (usingLiveCart) {
      updateMutation.mutate({ itemId: id, quantity: nextQty });
    } else {
      updatePreviewQty(id, nextQty);
    }
  };

  const handleRemove = (id: string) => {
    if (usingLiveCart) {
      removeMutation.mutate(id);
    } else {
      removePreviewItem(id);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={() => setOpen(false)}
      side="right"
      title="Shopping Bag"
    >
      <div className="flex min-h-full flex-col justify-between p-5 sm:p-6">
        {displayItems.length === 0 ? (
          <div className="my-auto flex flex-col items-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center border border-square-primary/15 bg-square-card">
              <ShoppingBag className="h-5 w-5 text-square-secondary" />
            </div>
            <h3 className="font-display text-xl font-medium tracking-tight">
              Your bag is empty
            </h3>
            <p className="mt-2 max-w-xs text-sm text-square-secondary">
              Explore heavyweight collegiate drops or customize a garment in the
              Print Studio.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/shop"
                onClick={() => setOpen(false)}
                className={buttonVariants({ variant: "default", size: "sm" })}
              >
                Shop Archive
              </Link>
              <Link
                href="/customize"
                onClick={() => setOpen(false)}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Print Studio
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {/* Free Express Shipping Meter */}
              <div className="space-y-2 border border-square-primary/12 bg-square-card/65 p-3">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-square-primary">
                  <Truck className="h-3.5 w-3.5 shrink-0" />
                  {remainingForFreeShipping === 0 ? (
                    <span className="font-semibold">
                      Complimentary Express Shipping Unlocked
                    </span>
                  ) : (
                    <span>
                      Add{" "}
                      <strong className="tabular-nums">
                        {formatINR(remainingForFreeShipping)}
                      </strong>{" "}
                      for Free Express Shipping
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full overflow-hidden bg-square-bg">
                  <div
                    className="h-full bg-square-accent transition-all duration-500"
                    style={{ width: `${shippingProgressPct}%` }}
                  />
                </div>
              </div>

              {usePreviewFallback && previewItems.length > 0 ? (
                <div className="border border-square-primary/15 bg-square-card px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-square-secondary">
                  Quick-added preview · Confirm size on product page if needed.
                </div>
              ) : null}

              <div className="divide-y divide-square-primary/12">
                {displayItems.map((item) => (
                  <div key={item.id} className="flex gap-3.5 py-4 first:pt-0 sm:gap-4">
                    {item.imageUrl ? (
                      <div className="h-24 w-20 shrink-0 overflow-hidden border border-square-primary/12 bg-square-card">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        className="flex h-24 w-20 shrink-0 items-center justify-center border border-square-primary/12"
                        style={{ backgroundColor: item.colorHex }}
                        aria-hidden="true"
                      >
                        <span className="font-mono text-[10px] font-semibold tracking-widest text-white mix-blend-difference">
                          SQ
                        </span>
                      </div>
                    )}

                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-display text-sm font-semibold leading-tight">
                            {item.title}
                          </p>
                          <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-square-secondary">
                            {item.variantLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={mutating}
                          onClick={() => handleRemove(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-square-secondary transition-colors hover:text-red-700 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center border border-square-primary/15 bg-square-bg">
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => handleQty(item.id, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="inline-flex h-9 w-9 items-center justify-center text-square-primary hover:bg-square-card disabled:opacity-40"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-7 text-center font-mono text-xs tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={mutating || item.quantity >= item.maxQuantity}
                            onClick={() => handleQty(item.id, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="inline-flex h-9 w-9 items-center justify-center text-square-primary hover:bg-square-card disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2 text-right">
                          {item.itemType === "custom_print" ? (
                            <Badge variant="accent">Custom</Badge>
                          ) : null}
                          <span className="font-mono text-sm font-medium tabular-nums">
                            {formatINR(item.unitPricePaise * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="sticky bottom-0 -mx-5 -mb-5 mt-6 space-y-4 border-t border-square-primary/15 bg-square-bg px-5 py-4 pb-safe sm:-mx-6 sm:-mb-6 sm:px-6 sm:py-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-[0.14em] text-square-secondary">
                  Subtotal
                </span>
                <span className="font-mono text-lg font-semibold tabular-nums">
                  {formatINR(subtotalPaise)}
                </span>
              </div>
              <p className="text-xs text-square-secondary">
                GST included. Promo codes &amp; Razorpay UPI/Cards at checkout.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/cart"
                  onClick={() => setOpen(false)}
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "w-full"
                  )}
                >
                  View Bag
                </Link>
                <Link
                  href="/checkout"
                  onClick={() => setOpen(false)}
                  className={cn(
                    buttonVariants({ variant: "default" }),
                    "w-full"
                  )}
                >
                  Checkout
                </Link>
              </div>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
