"use client";

import { useRef, useState, type ReactNode } from "react";

import {
  useIsTouchDevice,
  useMountedReducedMotion,
} from "@/components/reactbits/usePrefersReducedMotion";
import { cn } from "@/lib/utils";

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  spotlightColor?: string;
  radiusPx?: number;
}

export function SpotlightCard({
  children,
  className,
  innerClassName,
  spotlightColor = "rgba(23, 23, 23, 0.055)",
  radiusPx = 420,
}: SpotlightCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reduced = useMountedReducedMotion();
  const isTouch = useIsTouchDevice();
  const [coords, setCoords] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const allowEffect = !reduced && !isTouch;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!allowEffect || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => {
        if (allowEffect) setOpacity(1);
      }}
      onMouseLeave={() => setOpacity(0)}
      className={cn("relative overflow-hidden", className)}
    >
      {allowEffect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-500 ease-out"
          style={{
            opacity,
            background: `radial-gradient(${radiusPx}px circle at ${coords.x}px ${coords.y}px, ${spotlightColor}, transparent 75%)`,
          }}
        />
      ) : null}
      <div className={cn("relative z-20 h-full w-full", innerClassName)}>
        {children}
      </div>
    </div>
  );
}
