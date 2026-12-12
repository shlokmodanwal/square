"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { GlareHover } from "@/components/reactbits/GlareHover";
import { Magnet } from "@/components/reactbits/Magnet";
import { ShinyText } from "@/components/reactbits/ShinyText";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { isLightHex, TShirtVisual } from "@/components/storefront/TShirtVisual";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCustomBlanks } from "@/hooks/useCustomStudio";
import { cn, formatINR } from "@/lib/utils";

const BLANK_SWATCHES = [
  { name: "Obsidian", hex: "#171717" },
  { name: "Ivory Bone", hex: "#F8F7F4" },
  { name: "Graphite", hex: "#343434" },
  { name: "Raw Linen", hex: "#E9E7E2" },
];

export function StudioPreviewCard() {
  const [color, setColor] = useState(BLANK_SWATCHES[0]!);
  const [side, setSide] = useState<"front" | "back">("front");
  const [text, setText] = useState("CAMPUS 26");
  const { data: blanks } = useCustomBlanks();

  const startingPricePaise = blanks?.[0]?.base_price_paise ?? 99900;
  const inkColor = isLightHex(color.hex) ? "#171717" : "#C6F135";

  return (
    <SpotlightCard
      spotlightColor="rgba(23, 23, 23, 0.045)"
      className="border border-square-primary/14 bg-square-card/55"
      innerClassName="grid items-stretch lg:grid-cols-12"
    >
      <div className="border-b border-square-primary/14 p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
        <GlareHover>
          <TShirtVisual
            colorHex={color.hex}
            side={side}
            showPrintZone
            customText={text}
            customTextColor={inkColor}
            subLabel="280 GSM ATELIER"
            badgeText={`Zone · ${side}`}
            className="bg-square-bg"
          />
        </GlareHover>
      </div>

      <div className="flex flex-col justify-between space-y-8 p-6 sm:p-10 lg:col-span-7 lg:p-12">
        <div className="space-y-4">
          <ShinyText
            text="02 / Interactive Print Atelier"
            tone="light"
            speed={6}
            className="block font-mono text-[10px] uppercase tracking-[0.24em]"
          />
          <h3 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Bespoke placement,{" "}
            <span className="font-serif font-normal italic text-square-secondary">
              verified before press.
            </span>
          </h3>
          <p className="max-w-lg text-sm leading-relaxed text-square-secondary sm:text-base">
            Upload crisp 300 DPI club emblems, add custom collegiate typography
            across front or back zones, and receive instant transparent pricing
            with pre-press designer QA.
          </p>
        </div>

        <div className="grid gap-6 border-y border-square-primary/12 py-6 sm:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-square-secondary">
                Garment Shade
              </span>
              <span className="font-mono text-xs text-square-primary">
                {color.name}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {BLANK_SWATCHES.map((swatch) => {
                const active = color.name === swatch.name;
                return (
                  <button
                    key={swatch.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setColor(swatch)}
                    aria-label={swatch.name}
                    className={cn(
                      "h-8 w-8 rounded-full border border-square-primary/20 transition-transform",
                      active &&
                        "scale-110 ring-1 ring-square-primary ring-offset-2 ring-offset-square-card"
                    )}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <label
              htmlFor="preview-studio-text"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-square-secondary"
            >
              Typography Sample
            </label>
            <Input
              id="preview-studio-text"
              value={text}
              maxLength={14}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter collegiate mark"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSide(side === "front" ? "back" : "front")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              View {side === "front" ? "Back" : "Front"}
            </Button>
            <span className="font-mono text-xs tabular-nums text-square-secondary">
              From{" "}
              <strong className="text-square-primary">
                {formatINR(startingPricePaise)}
              </strong>
            </span>
          </div>

          <Magnet padding={40} magnetStrength={5}>
            <Link
              href="/customize"
              className={buttonVariants({ variant: "default", size: "md" })}
            >
              <span>Enter Print Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Magnet>
        </div>
      </div>
    </SpotlightCard>
  );
}
