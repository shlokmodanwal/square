import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string;
  delta?: string;
  icon: LucideIcon;
  highlight?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  delta,
  icon: Icon,
  highlight = false,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-[2px] border border-square-primary/12 p-5 transition-colors",
        highlight
          ? "bg-square-primary text-square-bg"
          : "bg-square-card text-square-primary",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "font-mono text-xs uppercase tracking-wider",
            highlight ? "text-square-bg/70" : "text-square-secondary"
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px]",
            highlight
              ? "bg-square-accent text-square-primary"
              : "bg-square-bg text-square-primary"
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">
        {value}
      </p>
      {delta ? (
        <p
          className={cn(
            "mt-1 font-mono text-xs",
            highlight ? "text-square-accent" : "text-square-secondary"
          )}
        >
          {delta}
        </p>
      ) : null}
    </div>
  );
}
