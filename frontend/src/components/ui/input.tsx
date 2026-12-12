import * as React from "react";

import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          "flex h-11 w-full rounded-[2px] border border-square-primary/20 bg-square-bg px-3.5 py-2 text-sm text-square-primary placeholder:text-square-secondary/50 transition-colors focus-visible:outline-none focus-visible:border-square-primary focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          "flex min-h-[108px] w-full rounded-[2px] border border-square-primary/20 bg-square-bg px-3.5 py-3 text-sm text-square-primary placeholder:text-square-secondary/50 transition-colors focus-visible:outline-none focus-visible:border-square-primary focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-square-secondary",
        className
      )}
      {...props}
    />
  );
}
