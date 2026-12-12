"use client";

import { useId } from "react";

import { cn } from "@/lib/utils";

export function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

interface TShirtVisualProps {
  colorHex?: string;
  side?: "front" | "back";
  showPrintZone?: boolean;
  customText?: string;
  customTextColor?: string;
  badgeText?: string;
  subLabel?: string;
  className?: string;
}

export function TShirtVisual({
  colorHex = "#171717",
  side = "front",
  showPrintZone = false,
  customText,
  customTextColor = "#C6F135",
  badgeText,
  subLabel,
  className,
}: TShirtVisualProps) {
  const gradId = useId().replace(/:/g, "");
  const isLight = isLightHex(colorHex);

  const strokeColor = isLight
    ? "rgba(23,23,23,0.22)"
    : "rgba(255,255,255,0.14)";
  const innerShadow = isLight
    ? "rgba(23,23,23,0.06)"
    : "rgba(0,0,0,0.32)";

  return (
    <div
      className={cn(
        "relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden bg-square-card/85 p-6",
        className
      )}
    >
      {/* Soft gallery spotlight */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.45) 0%, rgba(233,231,226,0) 70%)",
        }}
      />

      <svg
        viewBox="0 0 360 400"
        className="relative z-10 h-full w-full max-w-[290px] drop-shadow-[0_18px_28px_rgba(23,23,23,0.14)] transition-all duration-500"
        role="img"
        aria-label={`Oversized T-shirt ${side} view`}
      >
        <defs>
          <linearGradient id={`fold-${gradId}`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
            <stop offset="55%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor={innerShadow} />
          </linearGradient>
        </defs>

        {/* Heavyweight drop-shoulder boxy silhouette */}
        <path
          d="M128 38 C144 64, 216 64, 232 38 L278 52 L338 122 L296 164 L268 136 L268 360 L92 360 L92 136 L64 164 L22 122 L82 52 Z"
          fill={colorHex}
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Subtle volumetric drape shading */}
        <path
          d="M128 38 C144 64, 216 64, 232 38 L278 52 L338 122 L296 164 L268 136 L268 360 L92 360 L92 136 L64 164 L22 122 L82 52 Z"
          fill={`url(#fold-${gradId})`}
          pointerEvents="none"
        />

        {/* Neckline rib & inner back collar */}
        {side === "front" ? (
          <>
            <path
              d="M128 38 C144 50, 216 50, 232 38 C216 64, 144 64, 128 38 Z"
              fill={innerShadow}
            />
            <path
              d="M122 40 C142 72, 218 72, 238 40"
              fill="none"
              stroke={strokeColor}
              strokeWidth="6"
              strokeLinecap="round"
            />
            {/* Woven neck label */}
            <rect
              x="166"
              y="47"
              width="28"
              height="10"
              rx="1"
              fill="#F8F7F4"
              opacity="0.9"
            />
            <text
              x="180"
              y="54"
              textAnchor="middle"
              fill="#171717"
              fontSize="5"
              fontWeight="700"
              letterSpacing="1"
            >
              SQ
            </text>
          </>
        ) : (
          <path
            d="M124 39 C144 50, 216 50, 236 39"
            fill="none"
            stroke={strokeColor}
            strokeWidth="6"
            strokeLinecap="round"
          />
        )}

        {/* Shoulder & sleeve seams */}
        <line
          x1="82"
          y1="52"
          x2="92"
          y2="136"
          stroke={strokeColor}
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        <line
          x1="278"
          y1="52"
          x2="268"
          y2="136"
          stroke={strokeColor}
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        {/* Double-needle bottom hem */}
        <line
          x1="94"
          y1="346"
          x2="266"
          y2="346"
          stroke={strokeColor}
          strokeDasharray="3 3"
          strokeWidth="1"
        />

        {showPrintZone ? (
          <rect
            x="122"
            y="112"
            width="116"
            height="156"
            fill="none"
            stroke="#C6F135"
            strokeDasharray="4 4"
            strokeWidth="1.25"
          />
        ) : null}

        {customText ? (
          <g>
            <text
              x="180"
              y="178"
              textAnchor="middle"
              fill={customTextColor}
              fontSize="19"
              fontWeight="700"
              letterSpacing="3"
              style={{ fontFamily: "var(--font-space-grotesk), sans-serif" }}
            >
              {customText.slice(0, 14).toUpperCase()}
            </text>
            {subLabel ? (
              <text
                x="180"
                y="196"
                textAnchor="middle"
                fill={customTextColor}
                opacity="0.72"
                fontSize="7"
                letterSpacing="2.5"
                style={{ fontFamily: "var(--font-jetbrains-mono), monospace" }}
              >
                {subLabel.toUpperCase()}
              </text>
            ) : null}
          </g>
        ) : null}
      </svg>

      {badgeText ? (
        <span className="absolute left-3.5 top-3.5 z-20 border border-square-primary/15 bg-square-bg/95 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-square-primary backdrop-blur-sm">
          {badgeText}
        </span>
      ) : null}
    </div>
  );
}
