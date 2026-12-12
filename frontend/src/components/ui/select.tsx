"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import * as React from "react";
import { useEffect, useId, useRef, useState } from "react";

import { useMountedReducedMotion } from "@/components/reactbits/usePrefersReducedMotion";
import { cn } from "@/lib/utils";

export interface DropdownOption {
  value: string;
  label: string;
  subLabel?: string;
}

interface DropdownSelectProps {
  id?: string;
  label?: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function DropdownSelect({
  id,
  label,
  value,
  options,
  onChange,
  placeholder = "Select option",
  disabled = false,
  size = "md",
  className,
}: DropdownSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const reduced = useMountedReducedMotion();

  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (options.length === 0) return;
        const currIdx = options.findIndex((o) => o.value === value);
        const step = event.key === "ArrowDown" ? 1 : -1;
        const nextIdx = (currIdx + step + options.length) % options.length;
        const nextOpt = options[nextIdx];
        if (nextOpt) onChange(nextOpt.value);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, options, value, onChange]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-[2px] border border-square-primary/20 bg-square-bg px-3.5 text-left text-square-primary transition-colors hover:border-square-primary focus-visible:border-square-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          size === "sm" ? "h-10 text-xs sm:h-9" : "h-11 text-sm"
        )}
      >
        <span className="truncate font-medium">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-square-secondary transition-transform duration-200",
            open && "rotate-180 text-square-primary"
          )}
        />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.ul
            id={listboxId}
            role="listbox"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: reduced ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 right-0 z-50 mt-1.5 max-h-64 overflow-y-auto rounded-[2px] border border-square-primary bg-square-bg py-1 shadow-xl"
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex min-h-[42px] cursor-pointer items-center justify-between gap-3 px-3.5 py-2 transition-colors",
                    isSelected
                      ? "bg-square-primary text-square-bg"
                      : "text-square-primary hover:bg-square-card"
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{opt.label}</p>
                    {opt.subLabel ? (
                      <p
                        className={cn(
                          "truncate font-mono text-[10px] uppercase tracking-wider",
                          isSelected
                            ? "text-square-accent"
                            : "text-square-secondary"
                        )}
                      >
                        {opt.subLabel}
                      </p>
                    ) : null}
                  </div>
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-square-accent" />
                  ) : null}
                </li>
              );
            })}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export interface NativeSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  selectSize?: "sm" | "md";
}

export const NativeSelect = React.forwardRef<
  HTMLSelectElement,
  NativeSelectProps
>(({ className, selectSize = "md", children, ...props }, ref) => {
  return (
    <div className={cn("relative", className)}>
      <select
        ref={ref}
        className={cn(
          "w-full appearance-none rounded-[2px] border border-square-primary/20 bg-square-bg px-3.5 pr-9 text-square-primary transition-colors hover:border-square-primary/40 focus-visible:border-square-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          selectSize === "sm" ? "h-10 text-xs sm:h-9" : "h-11 text-sm"
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-square-secondary"
      />
    </div>
  );
});
NativeSelect.displayName = "NativeSelect";
