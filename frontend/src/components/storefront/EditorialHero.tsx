"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { BlurText } from "@/components/reactbits/BlurText";
import { CountUp } from "@/components/reactbits/CountUp";
import { GlareHover } from "@/components/reactbits/GlareHover";
import { Magnet } from "@/components/reactbits/Magnet";
import { ShinyText } from "@/components/reactbits/ShinyText";
import { Squares } from "@/components/reactbits/Squares";
import { TiltedCard } from "@/components/reactbits/TiltedCard";
import { useMountedReducedMotion } from "@/components/reactbits/usePrefersReducedMotion";
import { TShirtVisual } from "@/components/storefront/TShirtVisual";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatINR } from "@/lib/utils";

const HERO_PIECES = [
  {
    index: "01",
    label: "Monolith 01",
    subtitle: "260 GSM Boxy · Obsidian",
    slug: "/products/monolith-heavy-oversized-tee",
    colorHex: "#171717",
    textColor: "#C6F135",
    graphic: "MONOLITH",
    subLabel: "260 GSM ARCHIVE",
    pricePaise: 149900,
    tag: "Limited Capsule",
  },
  {
    index: "02",
    label: "IITB Mood Indigo",
    subtitle: "240 GSM · Ivory Bone",
    slug: "/products/iit-b-founder-campus-tee",
    colorHex: "#F8F7F4",
    textColor: "#171717",
    graphic: "CAMPUS 26",
    subLabel: "COLLEGE EDITION",
    pricePaise: 129900,
    tag: "Campus Drop",
  },
  {
    index: "03",
    label: "Atelier Blank 280",
    subtitle: "Print-Ready French Terry",
    slug: "/customize",
    colorHex: "#343434",
    textColor: "#C6F135",
    graphic: "ATELIER",
    subLabel: "DTG · PUFF · SCREEN",
    pricePaise: 99900,
    tag: "Custom Base",
  },
];

export function EditorialHero() {
  const [activeIdx, setActiveIdx] = useState(0);
  const reduced = useMountedReducedMotion();

  const activePiece = HERO_PIECES[activeIdx] ?? HERO_PIECES[0]!;

  return (
    <section className="relative overflow-hidden border-b border-square-primary/14 bg-square-bg">
      <div className="pointer-events-none absolute inset-0 z-0 opacity-90">
        <Squares
          direction="diagonal"
          speed={0.16}
          squareSize={56}
          borderColor="rgba(23, 23, 23, 0.048)"
          hoverFillColor="rgba(198, 241, 53, 0.16)"
        />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-stretch lg:grid-cols-12">
          {/* Left Editorial Column */}
          <div className="flex flex-col justify-between py-8 sm:py-16 lg:col-span-6 lg:border-r lg:border-square-primary/14 lg:py-20 lg:pr-12">
            <div className="space-y-6 sm:space-y-8">
              <div className="flex items-center gap-3">
                <span className="inline-block h-2 w-2 bg-square-accent ring-1 ring-square-primary" />
                <ShinyText
                  text="Autumn / Campus Archive · Edition 26"
                  tone="light"
                  speed={6}
                  className="font-mono text-[10px] uppercase tracking-[0.22em] sm:tracking-[0.26em]"
                />
              </div>

              <h1 className="font-display text-[2.65rem] font-semibold leading-[0.92] tracking-tight text-square-primary sm:text-7xl lg:text-[4.85rem]">
                <BlurText
                  animateOnMount
                  animateBy="words"
                  direction="bottom"
                  delay={60}
                  stepDuration={0.52}
                  segments={[
                    { text: "COLLEGIATE", breakAfter: true },
                    {
                      text: "form &",
                      className: "font-serif font-normal italic text-square-secondary",
                    },
                    { text: "IDENTITY." },
                  ]}
                />
              </h1>

              <p className="max-w-md text-sm leading-relaxed text-square-secondary sm:text-base">
                Heavyweight combed cotton silhouettes engineered for official
                university capsules and precision small-batch custom printing.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1 sm:gap-5 sm:pt-2">
                <Magnet padding={44} magnetStrength={5}>
                  <Link
                    href="/shop"
                    className={buttonVariants({ variant: "default", size: "lg" })}
                  >
                    <span>Explore Archive</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Magnet>

                <Link
                  href="/customize"
                  className="group inline-flex min-h-[44px] items-center gap-1.5 border-b border-square-primary pb-1 font-mono text-xs uppercase tracking-[0.16em] text-square-primary transition-colors hover:border-square-accent"
                >
                  <span>Open Print Studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-square-primary/14 pt-5 sm:mt-14 sm:gap-6 sm:pt-6">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-square-secondary sm:text-[10px] sm:tracking-[0.18em]">
                  01 / Weight
                </p>
                <p className="mt-1 font-display text-sm font-semibold sm:text-xl">
                  240–<CountUp from={180} to={280} duration={1.1} /> GSM
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-square-secondary sm:text-[10px] sm:tracking-[0.18em]">
                  02 / Press QA
                </p>
                <p className="mt-1 font-display text-sm font-semibold sm:text-xl">
                  <CountUp from={12} to={48} duration={1.1} suffix="H" /> Ready
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-square-secondary sm:text-[10px] sm:tracking-[0.18em]">
                  03 / Bulk
                </p>
                <p className="mt-1 font-display text-sm font-semibold sm:text-xl">
                  <CountUp from={5} to={15} duration={1.0} />+ Units
                </p>
              </div>
            </div>
          </div>

          {/* Right Interactive Lookbook Stage */}
          <div className="flex flex-col justify-between pb-10 pt-2 sm:py-10 lg:col-span-6 lg:py-14 lg:pl-12">
            <TiltedCard rotateAmplitude={4} scaleOnHover={1.01}>
              <div className="relative overflow-hidden border border-square-primary/14 bg-square-card">
                <GlareHover>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activePiece.index}
                      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 1 } : { opacity: 0, y: -10 }}
                      transition={{
                        duration: reduced ? 0 : 0.35,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      <TShirtVisual
                        colorHex={activePiece.colorHex}
                        customText={activePiece.graphic}
                        customTextColor={activePiece.textColor}
                        subLabel={activePiece.subLabel}
                        badgeText={activePiece.tag}
                        className="aspect-square"
                      />
                    </motion.div>
                  </AnimatePresence>
                </GlareHover>

                <div className="flex items-center justify-between gap-3 border-t border-square-primary/12 bg-square-bg px-4 py-3.5 sm:px-5 sm:py-4">
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-medium">
                      {activePiece.label}
                    </p>
                    <p className="truncate font-mono text-[11px] uppercase tracking-wider text-square-secondary">
                      {activePiece.subtitle}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {formatINR(activePiece.pricePaise)}
                    </span>
                    <Link
                      href={activePiece.slug}
                      className="inline-flex h-10 w-10 items-center justify-center border border-square-primary/20 text-square-primary transition-colors hover:bg-square-primary hover:text-square-bg"
                      aria-label={`Inspect ${activePiece.label}`}
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </TiltedCard>

            {/* Interactive Lookbook Switcher (horizontal snap rail on mobile, 3-col grid on sm+) */}
            <div className="no-scrollbar mt-4 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
              {HERO_PIECES.map((piece, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={piece.index}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveIdx(idx)}
                    className={cn(
                      "min-w-[152px] shrink-0 snap-start border px-3.5 py-2.5 text-left transition-all duration-300 sm:min-w-0",
                      isActive
                        ? "border-square-primary bg-square-primary text-square-bg"
                        : "border-square-primary/15 bg-square-bg text-square-primary hover:border-square-primary/40"
                    )}
                  >
                    <span
                      className={cn(
                        "block font-mono text-[10px]",
                        isActive ? "text-square-accent" : "text-square-secondary"
                      )}
                    >
                      {piece.index}
                    </span>
                    <span className="mt-0.5 block font-display text-xs font-medium sm:truncate">
                      {piece.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
