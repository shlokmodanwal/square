"use client";

import { motion } from "framer-motion";
import { Fragment } from "react";

import { useMountedReducedMotion } from "@/components/reactbits/usePrefersReducedMotion";
import { cn } from "@/lib/utils";

export interface BlurTextSegment {
  text: string;
  className?: string;
  breakAfter?: boolean;
}

interface BlurTextProps {
  text?: string;
  segments?: BlurTextSegment[];
  animateBy?: "words" | "letters";
  direction?: "top" | "bottom";
  delay?: number;
  stepDuration?: number;
  animateOnMount?: boolean;
  className?: string;
}

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function BlurText({
  text,
  segments,
  animateBy = "words",
  direction = "bottom",
  delay = 55,
  stepDuration = 0.48,
  animateOnMount = false,
  className,
}: BlurTextProps) {
  const reduced = useMountedReducedMotion();

  const resolvedSegments: BlurTextSegment[] =
    segments && segments.length > 0
      ? segments
      : [{ text: text ?? "" }];

  const yOffset = direction === "top" ? -14 : 14;
  let tokenIndex = 0;

  return (
    <span className={cn("inline", className)}>
      {resolvedSegments.map((seg, segIdx) => {
        const tokens =
          animateBy === "letters"
            ? Array.from(seg.text)
            : seg.text.split(" ");

        return (
          <Fragment key={`${segIdx}-${seg.text}`}>
            {tokens.map((token, idx) => {
              const currentOrder = tokenIndex++;
              const needsSpace =
                animateBy === "words" && idx < tokens.length - 1;
              return (
                <Fragment key={`${segIdx}-${idx}-${token}`}>
                  <motion.span
                    className={cn("inline-block will-change-transform", seg.className)}
                    initial={
                      reduced
                        ? false
                        : {
                            opacity: 0,
                            filter: "blur(8px)",
                            y: yOffset,
                          }
                    }
                    {...(animateOnMount
                      ? {
                          animate: {
                            opacity: 1,
                            filter: "blur(0px)",
                            y: 0,
                          },
                        }
                      : {
                          whileInView: {
                            opacity: 1,
                            filter: "blur(0px)",
                            y: 0,
                          },
                          viewport: { once: true, amount: "some" },
                        })}
                    transition={{
                      duration: reduced ? 0 : stepDuration,
                      delay: reduced ? 0 : (currentOrder * delay) / 1000,
                      ease: EDITORIAL_EASE,
                    }}
                  >
                    {token === " " ? "\u00A0" : token}
                  </motion.span>
                  {needsSpace ? " " : null}
                </Fragment>
              );
            })}
            {seg.breakAfter ? <br /> : segIdx < resolvedSegments.length - 1 ? " " : null}
          </Fragment>
        );
      })}
    </span>
  );
}
