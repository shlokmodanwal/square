"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

interface MarqueeProps {
  items: string[];
}

export function Marquee({ items }: MarqueeProps) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const shouldReduce = mounted ? Boolean(reduced) : false;

  const track = [...items, ...items, ...items];

  return (
    <div className="overflow-hidden border-y border-square-primary/14 bg-square-bg py-3.5 text-square-primary">
      {shouldReduce ? (
        <div className="flex flex-wrap justify-center gap-8 px-4 font-mono text-[11px] uppercase tracking-[0.22em] text-square-secondary">
          {items.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      ) : (
        <motion.div
          className="flex w-max items-center whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.24em] text-square-secondary"
          animate={{ x: ["0%", "-33.3333%"] }}
          transition={{ repeat: Infinity, duration: 34, ease: "linear" }}
        >
          {track.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="flex items-center gap-12 pr-12"
            >
              <span>{item}</span>
              <span className="h-1 w-1 bg-square-primary/40" />
            </span>
          ))}
        </motion.div>
      )}
    </div>
  );
}
