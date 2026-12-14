"use client";

import { useRef, useState } from "react";

import { isLightHex } from "@/components/storefront/TShirtVisual";
import { cn, sanitizeCloudinaryImageUrl } from "@/lib/utils";

interface StudioCanvasProps {
  colorHex: string;
  side: "front" | "back";
  artworkUrl: string | null;
  artworkSide: "front" | "back";
  artworkXPercent: number;
  artworkYPercent: number;
  artworkScale: number;
  onMoveArtwork?: (x: number, y: number) => void;
  text: string;
  textSide: "front" | "back";
  textColorHex: string;
  textXPercent: number;
  textYPercent: number;
  textScale: number;
  onMoveText?: (x: number, y: number) => void;
  onDragStart?: () => void;
  compact?: boolean;
  className?: string;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function StudioCanvas({
  colorHex,
  side,
  artworkUrl,
  artworkSide,
  artworkXPercent,
  artworkYPercent,
  artworkScale,
  onMoveArtwork,
  text,
  textSide,
  textColorHex,
  textXPercent,
  textYPercent,
  textScale,
  onMoveText,
  onDragStart,
  compact = false,
  className,
}: StudioCanvasProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const [draggingTarget, setDraggingTarget] = useState<
    "artwork" | "text" | null
  >(null);

  const isLight = isLightHex(colorHex);
  const strokeColor = isLight
    ? "rgba(23,23,23,0.22)"
    : "rgba(255,255,255,0.14)";
  const innerShadow = isLight
    ? "rgba(23,23,23,0.06)"
    : "rgba(0,0,0,0.32)";

  const safeArtworkUrl = sanitizeCloudinaryImageUrl(artworkUrl, {
    allowBlob: true,
  });
  const showArtwork = Boolean(safeArtworkUrl) && artworkSide === side;
  const showText = Boolean(text.trim()) && textSide === side;

  const activeX =
    draggingTarget === "artwork"
      ? artworkXPercent
      : draggingTarget === "text"
      ? textXPercent
      : null;
  const activeY =
    draggingTarget === "artwork"
      ? artworkYPercent
      : draggingTarget === "text"
      ? textYPercent
      : null;

  const xAligned = activeX !== null && Math.abs(activeX - 50) <= 2;
  const yAligned = activeY !== null && Math.abs(activeY - 50) <= 2;

  const updatePosition = (clientX: number, clientY: number) => {
    if (!zoneRef.current || !draggingTarget) return;
    const rect = zoneRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawX = Math.round(
      clamp(((clientX - rect.left) / rect.width) * 100, 18, 82)
    );
    const rawY = Math.round(
      clamp(((clientY - rect.top) / rect.height) * 100, 15, 85)
    );
    const xPct = Math.abs(rawX - 50) <= 2 ? 50 : rawX;
    const yPct = Math.abs(rawY - 50) <= 2 ? 50 : rawY;

    if (draggingTarget === "artwork" && onMoveArtwork) {
      onMoveArtwork(xPct, yPct);
    } else if (draggingTarget === "text" && onMoveText) {
      onMoveText(xPct, yPct);
    }
  };

  const handleKeyboardNudge = (
    target: "artwork" | "text",
    e: React.KeyboardEvent<HTMLDivElement>
  ) => {
    const step = e.shiftKey ? 5 : 1;
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowLeft") dx = -step;
    else if (e.key === "ArrowRight") dx = step;
    else if (e.key === "ArrowUp") dy = -step;
    else if (e.key === "ArrowDown") dy = step;
    else return;

    e.preventDefault();
    onDragStart?.();
    if (target === "artwork" && onMoveArtwork) {
      onMoveArtwork(
        clamp(artworkXPercent + dx, 18, 82),
        clamp(artworkYPercent + dy, 15, 85)
      );
    } else if (target === "text" && onMoveText) {
      onMoveText(
        clamp(textXPercent + dx, 18, 82),
        clamp(textYPercent + dy, 15, 85)
      );
    }
  };

  return (
    <div
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden border border-square-primary/15 bg-square-card transition-all",
        compact ? "aspect-[5/4] max-h-[260px] p-3" : "aspect-[4/5] p-5 sm:p-6",
        className
      )}
    >
      {/* Locked 9:10 container matching viewBox="0 0 360 400" so CSS percentages match SVG print zone 1:1 */}
      <div
        className={cn(
          "relative aspect-[360/400] w-full",
          compact ? "max-w-[185px]" : "max-w-[330px]"
        )}
      >
        <svg
          viewBox="0 0 360 400"
          className="h-full w-full drop-shadow-[0_18px_28px_rgba(23,23,23,0.14)]"
          role="img"
          aria-label={`Custom T-shirt ${side} canvas`}
        >
          <path
            d="M128 38 C144 64, 216 64, 232 38 L278 52 L338 122 L296 164 L268 136 L268 360 L92 360 L92 136 L64 164 L22 122 L82 52 Z"
            fill={colorHex}
            stroke={strokeColor}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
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
          <line
            x1="94"
            y1="346"
            x2="266"
            y2="346"
            stroke={strokeColor}
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <rect
            x="116"
            y="106"
            width="128"
            height="168"
            fill="none"
            stroke="#C6F135"
            strokeDasharray="4 4"
            strokeWidth="1.25"
          />
        </svg>

        {/* Interactive Print Zone Overlay matched 1:1 to SVG rect x=116/360, y=106/400, w=128/360, h=168/400 */}
        <div
          ref={zoneRef}
          onPointerMove={(e) => {
            if (draggingTarget) updatePosition(e.clientX, e.clientY);
          }}
          onPointerUp={() => setDraggingTarget(null)}
          onPointerCancel={() => setDraggingTarget(null)}
          className="absolute overflow-hidden touch-none"
          style={{
            left: "32.222%",
            top: "26.5%",
            width: "35.556%",
            height: "42%",
          }}
        >
          {/* Center alignment crosshairs visible while dragging */}
          {draggingTarget ? (
            <>
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-colors",
                  xAligned ? "bg-square-accent" : "bg-square-primary/25"
                )}
              />
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 transition-colors",
                  yAligned ? "bg-square-accent" : "bg-square-primary/25"
                )}
              />
            </>
          ) : null}

          {showArtwork && safeArtworkUrl ? (
            <div
              role="button"
              tabIndex={0}
              aria-label="Drag artwork inside print zone or use arrow keys to nudge"
              onKeyDown={(e) => handleKeyboardNudge("artwork", e)}
              onPointerDown={(e) => {
                onDragStart?.();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingTarget("artwork");
              }}
              onPointerMove={(e) => {
                if (draggingTarget === "artwork") {
                  updatePosition(e.clientX, e.clientY);
                }
              }}
              onPointerUp={() => setDraggingTarget(null)}
              className={cn(
                "absolute cursor-grab select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-square-accent active:cursor-grabbing",
                draggingTarget === "artwork" && "ring-1 ring-square-accent"
              )}
              style={{
                left: `${artworkXPercent}%`,
                top: `${artworkYPercent}%`,
                transform: `translate(-50%, -50%) scale(${artworkScale})`,
                transformOrigin: "center",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safeArtworkUrl}
                alt="Custom uploaded artwork"
                draggable={false}
                className={cn(
                  "object-contain",
                  compact ? "max-h-12 max-w-12" : "max-h-20 max-w-20"
                )}
              />
            </div>
          ) : null}

          {showText ? (
            <div
              role="button"
              tabIndex={0}
              aria-label="Drag custom text inside print zone or use arrow keys to nudge"
              onKeyDown={(e) => handleKeyboardNudge("text", e)}
              onPointerDown={(e) => {
                onDragStart?.();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingTarget("text");
              }}
              onPointerMove={(e) => {
                if (draggingTarget === "text") {
                  updatePosition(e.clientX, e.clientY);
                }
              }}
              onPointerUp={() => setDraggingTarget(null)}
              className={cn(
                "absolute w-[90%] cursor-grab select-none px-1 text-center font-display font-bold uppercase tracking-widest focus:outline-none focus-visible:ring-2 focus-visible:ring-square-accent active:cursor-grabbing",
                draggingTarget === "text" && "ring-1 ring-square-accent"
              )}
              style={{
                left: `${textXPercent}%`,
                top: `${textYPercent}%`,
                color: textColorHex,
                fontSize: `${Math.round((compact ? 10 : 14) * textScale)}px`,
                lineHeight: 1.15,
                transform: "translate(-50%, -50%)",
                wordBreak: "break-word",
              }}
            >
              {text}
            </div>
          ) : null}
        </div>
      </div>

      <span className="absolute left-3 top-3 border border-square-primary/15 bg-square-bg/95 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-square-primary sm:left-4 sm:top-4 sm:px-3">
        {side} zone
      </span>

      {draggingTarget && activeX !== null && activeY !== null ? (
        <span className="absolute right-3 top-3 border border-square-accent bg-square-primary px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-square-accent sm:right-4 sm:top-4">
          {draggingTarget} · X {activeX}% · Y {activeY}%
          {xAligned && yAligned ? " · CENTERED" : ""}
        </span>
      ) : null}

      <span className="absolute bottom-2.5 right-3 font-mono text-[10px] uppercase tracking-[0.14em] text-square-secondary sm:bottom-3 sm:right-4">
        Drag or Arrow keys
      </span>
    </div>
  );
}
