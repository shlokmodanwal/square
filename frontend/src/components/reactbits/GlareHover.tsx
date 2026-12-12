"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface GlareHoverProps {
  children: ReactNode;
  className?: string;
}

export function GlareHover({ children, className }: GlareHoverProps) {
  return (
    <div className={cn("group/glare relative overflow-hidden", className)}>
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/glare:translate-x-[140%] motion-reduce:hidden"
      />
    </div>
  );
}
