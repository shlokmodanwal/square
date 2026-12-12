"use client";

import { cn } from "@/lib/utils";

interface ShinyTextProps {
  text: string;
  disabled?: boolean;
  speed?: number;
  tone?: "dark" | "light";
  className?: string;
}

export function ShinyText({
  text,
  disabled = false,
  speed = 5,
  tone = "light",
  className,
}: ShinyTextProps) {
  const gradientStyle =
    tone === "dark"
      ? "linear-gradient(120deg, rgba(198,241,53,0.72) 38%, rgba(248,247,244,0.98) 50%, rgba(198,241,53,0.72) 62%)"
      : "linear-gradient(120deg, rgba(52,52,52,0.75) 38%, rgba(23,23,23,1) 50%, rgba(52,52,52,0.75) 62%)";

  return (
    <span
      className={cn(
        "inline-block bg-clip-text",
        !disabled && "animate-square-shine text-transparent",
        disabled && (tone === "dark" ? "text-square-accent" : "text-square-secondary"),
        className
      )}
      style={
        disabled
          ? undefined
          : {
              backgroundImage: gradientStyle,
              backgroundSize: "220% 100%",
              WebkitBackgroundClip: "text",
              animationDuration: `${speed}s`,
            }
      }
    >
      {text}
    </span>
  );
}
