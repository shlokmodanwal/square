import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { ShinyText } from "@/components/reactbits/ShinyText";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  italicWord?: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  italicWord,
  description,
  actionLabel,
  actionHref,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-5 border-b border-square-primary/14 pb-6 sm:flex-row sm:items-end",
        className
      )}
    >
      <div className="space-y-2.5">
        <ShinyText
          text={eyebrow}
          tone="light"
          speed={7}
          className="block font-mono text-[10px] uppercase tracking-[0.24em]"
        />
        <h2 className="font-display text-3xl font-semibold tracking-tight text-square-primary sm:text-4xl lg:text-5xl">
          {title}{" "}
          {italicWord ? (
            <span className="font-serif font-normal italic text-square-secondary">
              {italicWord}
            </span>
          ) : null}
        </h2>
        {description ? (
          <p className="max-w-xl text-sm leading-relaxed text-square-secondary">
            {description}
          </p>
        ) : null}
      </div>

      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="group inline-flex items-center gap-2 border-b border-square-primary/30 pb-1 font-mono text-[11px] uppercase tracking-[0.18em] text-square-primary transition-colors hover:border-square-primary"
        >
          <span>{actionLabel}</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      ) : null}
    </div>
  );
}
