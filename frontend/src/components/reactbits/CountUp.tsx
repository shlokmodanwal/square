"use client";

import { useInView, useMotionValue, useSpring } from "framer-motion";
import { useCallback, useEffect, useRef } from "react";

import { useMountedReducedMotion } from "@/components/reactbits/usePrefersReducedMotion";

interface CountUpProps {
  to: number;
  from?: number;
  direction?: "up" | "down";
  delay?: number;
  duration?: number;
  className?: string;
  separator?: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

export function CountUp({
  to,
  from = 0,
  direction = "up",
  delay = 0,
  duration = 1.4,
  className = "",
  separator = "",
  prefix = "",
  suffix = "",
  decimals = 0,
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useMountedReducedMotion();
  const isInView = useInView(ref, { once: true, amount: "some" });

  const initialVal = direction === "down" ? to : from;
  const targetVal = direction === "down" ? from : to;

  const motionValue = useMotionValue(initialVal);
  const damping = 22 + 36 * (1 / duration);
  const stiffness = 95 * (1 / duration);
  const springValue = useSpring(motionValue, { damping, stiffness });

  const formatNumber = useCallback(
    (num: number) => {
      const fixed = num.toFixed(decimals);
      const formatted = separator
        ? Number(fixed).toLocaleString("en-IN", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })
        : fixed;
      return `${prefix}${formatted}${suffix}`;
    },
    [decimals, prefix, separator, suffix]
  );

  useEffect(() => {
    if (!ref.current) return;
    ref.current.textContent = reduced
      ? formatNumber(targetVal)
      : formatNumber(initialVal);
  }, [reduced, formatNumber, initialVal, targetVal]);

  useEffect(() => {
    if (!isInView || reduced) return;
    const timer = window.setTimeout(() => {
      motionValue.set(targetVal);
    }, delay * 1000);
    return () => window.clearTimeout(timer);
  }, [isInView, reduced, motionValue, targetVal, delay]);

  useEffect(() => {
    const unsubscribe = springValue.on("change", (latest) => {
      if (ref.current) {
        ref.current.textContent = formatNumber(latest);
      }
    });
    return () => unsubscribe();
  }, [springValue, formatNumber]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatNumber(targetVal)}
    </span>
  );
}
