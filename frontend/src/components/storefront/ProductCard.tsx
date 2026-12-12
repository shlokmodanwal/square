"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { GlareHover } from "@/components/reactbits/GlareHover";
import { isLightHex, TShirtVisual } from "@/components/storefront/TShirtVisual";
import { useAddToCart } from "@/hooks/useCart";
import { cn, formatINR } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";
import type { Product, ProductVariant } from "@/types/catalogue";

export interface ProductCardColor {
  name: string;
  hex: string;
  variantId?: string;
  resolvedSize?: string;
  availableQuantity?: number;
  imageUrl?: string | null;
}

export interface ProductCardData {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  pricePaise: number;
  compareAtPaise?: number;
  badge?: string;
  gsm?: number;
  colors: ProductCardColor[];
  graphicLabel?: string;
  primaryVariantId?: string;
  primarySize?: string;
  imageUrl?: string | null;
}

function pickVariantForColor(
  variants: ProductVariant[],
  colorName: string
): ProductVariant | undefined {
  const matching = variants.filter((v) => v.color_name === colorName);
  return (
    matching.find((v) => v.size === "L" && v.available_quantity > 0) ??
    matching.find((v) => v.available_quantity > 0) ??
    matching[0]
  );
}

export function mapApiProductToCard(product: Product): ProductCardData {
  const primaryImage =
    product.images.find((i) => i.is_primary)?.url ??
    product.images[0]?.url ??
    null;

  const uniqueColorMap = new Map<string, ProductCardColor>();
  for (const variant of product.variants) {
    if (!uniqueColorMap.has(variant.color_name)) {
      const chosen = pickVariantForColor(product.variants, variant.color_name);
      const colorImage =
        product.images.find((i) => i.variant_color === variant.color_name)?.url ??
        primaryImage;
      uniqueColorMap.set(variant.color_name, {
        name: variant.color_name,
        hex: variant.color_hex,
        variantId: chosen?.id,
        resolvedSize: chosen?.size ?? "L",
        availableQuantity: chosen?.available_quantity ?? 0,
        imageUrl: colorImage,
      });
    }
  }
  const uniqueColors = Array.from(uniqueColorMap.values());

  const primaryVariant =
    product.variants.find((v) => v.size === "L" && v.available_quantity > 0) ??
    product.variants.find((v) => v.available_quantity > 0) ??
    product.variants[0];

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    subtitle: `${product.fit_type.charAt(0).toUpperCase()}${product.fit_type.slice(1)} Cut`,
    pricePaise: product.base_price_paise,
    compareAtPaise: product.compare_at_price_paise ?? undefined,
    badge: product.is_customizable_blank ? "Print Blank" : undefined,
    gsm: product.fabric_gsm ?? undefined,
    colors:
      uniqueColors.length > 0
        ? uniqueColors
        : [{ name: "Obsidian Black", hex: "#171717", resolvedSize: "L" }],
    primaryVariantId: primaryVariant?.id,
    primarySize: primaryVariant?.size ?? "L",
    imageUrl: primaryImage,
  };
}

export function ProductCard({
  product,
  className,
}: {
  product: ProductCardData;
  className?: string;
}) {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const addPreviewItem = useCartStore((s) => s.addPreviewItem);
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);
  const addToast = useUiStore((s) => s.addToast);
  const addToCartMutation = useAddToCart();

  const activeColor = product.colors[selectedColorIdx] ??
    product.colors[0] ?? {
      name: "Obsidian",
      hex: "#171717",
      resolvedSize: "L",
    };

  const targetVariantId = activeColor.variantId ?? product.primaryVariantId;
  const resolvedSize = activeColor.resolvedSize ?? product.primarySize ?? "L";
  const isOutOfStock =
    typeof activeColor.availableQuantity === "number" &&
    activeColor.availableQuantity <= 0 &&
    Boolean(targetVariantId);

  const displayedImage =
    activeColor.imageUrl !== undefined
      ? activeColor.imageUrl
      : product.imageUrl;

  const handleQuickAdd = () => {
    if (isOutOfStock) return;

    if (targetVariantId) {
      addToCartMutation.mutate({
        variant_id: targetVariantId,
        quantity: 1,
      });
      return;
    }

    addPreviewItem({
      id: `${product.id}-${activeColor.name}-${resolvedSize}`,
      title: product.title,
      variantLabel: `${activeColor.name} · ${resolvedSize}`,
      colorHex: activeColor.hex,
      imageUrl: displayedImage,
      itemType: "ready_made",
      unitPricePaise: product.pricePaise,
      quantity: 1,
    });
    addToast({
      title: "Added to Bag",
      description: `${product.title} (${activeColor.name} · ${resolvedSize})`,
      tone: "accent",
    });
    setCartDrawerOpen(true);
  };

  return (
    <article className={cn("group flex flex-col", className)}>
      <div className="relative overflow-hidden border border-square-primary/10 bg-square-card">
        <GlareHover>
          <Link href={`/products/${product.slug}`} className="block">
            {displayedImage ? (
              <div className="relative aspect-[4/5] w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={displayedImage}
                  alt={`${product.title} — ${activeColor.name}`}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                {product.badge ? (
                  <span className="absolute left-3.5 top-3.5 border border-square-primary/15 bg-square-bg/95 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-square-primary">
                    {product.badge}
                  </span>
                ) : null}
              </div>
            ) : (
              <TShirtVisual
                colorHex={activeColor.hex}
                customText={product.graphicLabel}
                customTextColor={
                  isLightHex(activeColor.hex) ? "#171717" : "#C6F135"
                }
                subLabel={product.gsm ? `${product.gsm} GSM` : undefined}
                badgeText={product.badge}
                className="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            )}
          </Link>
        </GlareHover>

        <button
          type="button"
          onClick={handleQuickAdd}
          disabled={addToCartMutation.isPending || isOutOfStock}
          className="absolute bottom-3 right-3 z-20 inline-flex h-10 items-center gap-1.5 bg-square-primary px-3.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-square-bg transition-all duration-300 hover:bg-square-accent hover:text-square-primary focus-visible:translate-y-0 focus-visible:opacity-100 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100"
        >
          {isOutOfStock ? (
            <span>Sold Out</span>
          ) : (
            <>
              <Plus className="h-3 w-3" />
              <span>
                {addToCartMutation.isPending
                  ? "Adding"
                  : `Quick Add · ${resolvedSize}`}
              </span>
            </>
          )}
        </button>
      </div>

      <div className="mt-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <Link
            href={`/products/${product.slug}`}
            className="block truncate font-display text-base font-medium tracking-tight text-square-primary transition-colors hover:text-square-secondary"
          >
            {product.title}
          </Link>
          <p className="font-mono text-[11px] uppercase tracking-wider text-square-secondary/85">
            {product.subtitle}
            {product.gsm ? ` · ${product.gsm} GSM` : ""}
          </p>
        </div>

        <div className="shrink-0 text-right tabular-nums">
          <span className="block font-mono text-sm font-medium text-square-primary">
            {formatINR(product.pricePaise)}
          </span>
          {product.compareAtPaise ? (
            <span className="font-mono text-[11px] text-square-secondary/75 line-through">
              {formatINR(product.compareAtPaise)}
            </span>
          ) : null}
        </div>
      </div>

      {/* Larger 36px touch-hit target wrapping crisp 16px dots */}
      <div className="mt-1.5 flex items-center -ml-2">
        {product.colors.map((color, idx) => {
          const active = idx === selectedColorIdx;
          return (
            <button
              key={color.name}
              type="button"
              onClick={() => setSelectedColorIdx(idx)}
              aria-label={`Preview ${color.name}`}
              aria-pressed={active}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-105"
            >
              <span
                className={cn(
                  "h-4 w-4 rounded-full border border-black/25 transition-all",
                  active &&
                    "scale-110 ring-1 ring-square-primary ring-offset-2 ring-offset-square-bg"
                )}
                style={{ backgroundColor: color.hex }}
              />
            </button>
          );
        })}
      </div>
    </article>
  );
}
