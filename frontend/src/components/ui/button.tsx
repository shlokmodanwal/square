import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[2px] text-xs font-medium uppercase tracking-[0.14em] transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-square-primary focus-visible:ring-offset-2 focus-visible:ring-offset-square-bg disabled:pointer-events-none disabled:opacity-40 active:scale-[0.985]",
  {
    variants: {
      variant: {
        default:
          "bg-square-primary text-square-bg hover:bg-square-secondary",
        accent:
          "bg-square-accent text-square-primary font-semibold hover:bg-square-primary hover:text-square-accent",
        secondary:
          "bg-square-card text-square-primary hover:bg-square-primary/10",
        outline:
          "border border-square-primary/25 bg-transparent text-square-primary hover:border-square-primary hover:bg-square-primary hover:text-square-bg",
        ghost:
          "bg-transparent text-square-primary hover:bg-square-card/70",
        destructive:
          "bg-red-700 text-white hover:bg-red-800",
      },
      size: {
        sm: "h-10 px-4 text-[11px] sm:h-9",
        md: "h-11 px-6 text-xs",
        lg: "h-13 px-8 py-4 text-xs",
        icon: "h-11 w-11 sm:h-10 sm:w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
