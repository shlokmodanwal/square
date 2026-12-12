"use client";

import { Ruler } from "lucide-react";

import { cn } from "@/lib/utils";
import type { SizeCode } from "@/types/common";

export interface ColorOption {
  name: string;
  hex: string;
}

export interface SizeOption {
  size: SizeCode;
  availableQty: number;
}

interface VariantSelectorProps {
  colors: ColorOption[];
  selectedColor: string;
  onSelectColor: (colorName: string) => void;
  sizes: SizeOption[];
  selectedSize: SizeCode;
  onSelectSize: (size: SizeCode) => void;
  fitLabel?: string;
  onOpenSizeGuide?: () => void;
}

export function VariantSelector({
  colors,
  selectedColor,
  onSelectColor,
  sizes,
  selectedSize,
  onSelectSize,
  fitLabel = "Relaxed Boxy Fit",
  onOpenSizeGuide,
}: VariantSelectorProps) {
  const activeSizeInfo = sizes.find((s) => s.size === selectedSize);
  const lowStockCount =
    activeSizeInfo &&
    activeSizeInfo.availableQty > 0 &&
    activeSizeInfo.availableQty <= 5
      ? activeSizeInfo.availableQty
      : null;

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-square-secondary">
            Colourway
          </span>
          <span className="font-mono text-xs text-square-primary">
            {selectedColor}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {colors.map((color) => {
            const active = color.name === selectedColor;
            return (
              <button
                key={color.name}
                type="button"
                onClick={() => onSelectColor(color.name)}
                aria-label={`Select colour ${color.name}`}
                aria-pressed={active}
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-full border transition-all sm:h-9 sm:w-9",
                  active
                    ? "border-square-primary ring-1 ring-square-primary ring-offset-2 ring-offset-square-bg"
                    : "border-square-primary/20 hover:scale-105"
                )}
              >
                <span
                  className="h-6 w-6 rounded-full border border-black/15 sm:h-5 sm:w-5"
                  style={{ backgroundColor: color.hex }}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-square-secondary">
            Size · {fitLabel}
          </span>
          {onOpenSizeGuide ? (
            <button
              type="button"
              onClick={onOpenSizeGuide}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-square-primary underline decoration-square-accent decoration-2 underline-offset-4 hover:text-square-secondary"
            >
              <Ruler className="h-3.5 w-3.5" />
              <span>Size Guide</span>
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {sizes.map((option) => {
            const active = option.size === selectedSize;
            const outOfStock = option.availableQty <= 0;
            return (
              <button
                key={option.size}
                type="button"
                disabled={outOfStock}
                aria-pressed={active}
                onClick={() => onSelectSize(option.size)}
                className={cn(
                  "h-11 border font-mono text-xs font-medium transition-colors",
                  active
                    ? "border-square-primary bg-square-primary text-square-bg"
                    : "border-square-primary/20 bg-square-bg text-square-primary hover:border-square-primary",
                  outOfStock &&
                    "cursor-not-allowed opacity-35 line-through hover:border-square-primary/20"
                )}
              >
                {option.size}
              </button>
            );
          })}
        </div>
        {lowStockCount !== null ? (
          <p className="font-mono text-[11px] font-medium text-amber-800">
            Only {lowStockCount} unit{lowStockCount === 1 ? "" : "s"} remaining
            in size {selectedSize}.
          </p>
        ) : null}
      </div>
    </div>
  );
}
