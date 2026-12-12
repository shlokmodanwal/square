import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { StudioPreviewCard } from "@/components/customizer/StudioPreviewCard";
import { Marquee } from "@/components/motion/Marquee";
import { HairlineRule, Reveal } from "@/components/motion/Reveal";
import { Magnet } from "@/components/reactbits/Magnet";
import { ShinyText } from "@/components/reactbits/ShinyText";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { Squares } from "@/components/reactbits/Squares";
import { EditorialHero } from "@/components/storefront/EditorialHero";
import { FeaturedDropsGrid } from "@/components/storefront/FeaturedDropsGrid";
import { SectionHeader } from "@/components/storefront/SectionHeader";
import { buttonVariants } from "@/components/ui/button";

const TICKER_ITEMS = [
  "240–280 GSM COMBED COTTON",
  "OFFICIAL UNIVERSITY CAPSULES",
  "DTG · PUFF INK · SCREEN · EMBROIDERY",
  "CLUB & FEST BULK FROM 15 PIECES",
  "PRE-PRESS DESIGNER QA ON EVERY PRINT",
];

export default function HomePage() {
  return (
    <div>
      <EditorialHero />

      <Marquee items={TICKER_ITEMS} />

      {/* Dual-Channel Editorial Split */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid border border-square-primary/14 md:grid-cols-2">
          <Reveal className="flex border-b border-square-primary/14 md:border-b-0 md:border-r">
            <SpotlightCard
              spotlightColor="rgba(23, 23, 23, 0.05)"
              className="flex w-full bg-square-bg p-8 sm:p-12"
              innerClassName="flex flex-col justify-between"
            >
              <div className="space-y-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-square-muted">
                  01 / Ready-Made Merchandise
                </span>
                <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Seasonal Drops &amp;{" "}
                  <span className="font-serif font-normal italic text-square-secondary">
                    College Edition
                  </span>
                </h2>
                <p className="max-w-md text-sm leading-relaxed text-square-secondary">
                  Signature boxy silhouettes, limited-run graphic capsules, and
                  verified campus merchandise crafted in pre-shrunk heavyweight
                  jersey.
                </p>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-5 border-t border-square-primary/12 pt-6">
                <Magnet padding={36} magnetStrength={5}>
                  <Link
                    href="/shop"
                    className={buttonVariants({ variant: "default", size: "md" })}
                  >
                    Shop Ready-Made
                  </Link>
                </Magnet>
                <Link
                  href="/college-edition"
                  className="group inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.16em] text-square-primary hover:underline"
                >
                  <span>Browse Campuses</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              </div>
            </SpotlightCard>
          </Reveal>

          <Reveal delay={0.08} className="flex">
            <SpotlightCard
              spotlightColor="rgba(198, 241, 53, 0.14)"
              className="flex w-full bg-square-card/75 p-8 sm:p-12"
              innerClassName="flex flex-col justify-between"
            >
              <div className="space-y-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-square-muted">
                  02 / Custom Atelier &amp; Bulk
                </span>
                <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Design Lab &amp;{" "}
                  <span className="font-serif font-normal italic text-square-secondary">
                    Club Orders
                  </span>
                </h2>
                <p className="max-w-md text-sm leading-relaxed text-square-secondary">
                  Upload club crests, layer typography, inspect live placement, or
                  request tiered volume quotes starting at 15 pieces for fests and
                  societies.
                </p>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-5 border-t border-square-primary/12 pt-6">
                <Magnet padding={36} magnetStrength={5}>
                  <Link
                    href="/customize"
                    className={buttonVariants({ variant: "accent", size: "md" })}
                  >
                    Open Studio
                  </Link>
                </Magnet>
                <Link
                  href="/bulk-orders"
                  className="group inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.16em] text-square-primary hover:underline"
                >
                  <span>Bulk Quote Desk</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>
      </section>

      {/* Featured Lookbook Grid */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Selected Archive"
          title="Featured"
          italicWord="Pieces"
          description="Engineered proportions with clean necklines, structured drape, and crisp print fidelity."
          actionLabel="View Full Archive"
          actionHref="/shop"
        />

        <FeaturedDropsGrid />
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <HairlineRule />
      </div>

      {/* Interactive Custom Studio Preview */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Reveal>
          <StudioPreviewCard />
        </Reveal>
      </section>

      {/* Collegiate Collective Dark Atelier Band */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <SpotlightCard
            spotlightColor="rgba(198, 241, 53, 0.09)"
            radiusPx={520}
            className="border border-square-primary bg-square-ink px-6 py-14 text-square-bg sm:px-14 sm:py-20"
          >
            <div className="pointer-events-none absolute inset-0 z-0 opacity-85">
              <Squares
                direction="right"
                speed={0.14}
                squareSize={54}
                borderColor="rgba(255, 255, 255, 0.04)"
                hoverFillColor="rgba(198, 241, 53, 0.1)"
              />
            </div>

            <div className="relative z-10 grid gap-12 lg:grid-cols-12 lg:items-end">
              <div className="space-y-5 lg:col-span-6">
                <span className="inline-block border-b border-square-accent pb-1 font-mono text-[10px] uppercase tracking-[0.24em]">
                  <ShinyText text="Campus Collective" tone="dark" speed={5} />
                </span>
                <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
                  Built for fests,{" "}
                  <span className="font-serif font-normal italic text-square-bg/75">
                    societies &amp;
                  </span>{" "}
                  graduating batches.
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-square-bg/70 sm:text-base">
                  Every custom and bulk campus run undergoes strict colour-match
                  and DPI verification before hitting the press—ensuring your
                  society merch wears like a retail label.
                </p>
                <div className="pt-3">
                  <Magnet padding={40} magnetStrength={5}>
                    <Link
                      href="/bulk-orders"
                      className={buttonVariants({ variant: "accent", size: "lg" })}
                    >
                      <span>Request Campus Quote</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Magnet>
                </div>
              </div>

              <div className="grid divide-y divide-white/12 border-t border-white/12 lg:col-span-6 lg:border-t-0">
                <div className="flex items-baseline justify-between gap-6 py-5">
                  <span className="font-mono text-xs text-square-accent">01</span>
                  <div className="flex-1">
                    <h3 className="font-display text-base font-medium">
                      Verified University Capsules
                    </h3>
                    <p className="mt-1 text-xs text-square-bg/65">
                      Dedicated campus portals and time-boxed batch drops.
                    </p>
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-6 py-5">
                  <span className="font-mono text-xs text-square-accent">02</span>
                  <div className="flex-1">
                    <h3 className="font-display text-base font-medium">
                      Pre-Press Designer Approval
                    </h3>
                    <p className="mt-1 text-xs text-square-bg/65">
                      Human QA checks bleed, contrast, and DPI before printing.
                    </p>
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-6 py-5">
                  <span className="font-mono text-xs text-square-accent">03</span>
                  <div className="flex-1">
                    <h3 className="font-display text-base font-medium">
                      End-to-End Production Tracking
                    </h3>
                    <p className="mt-1 text-xs text-square-bg/65">
                      Follow every stage from print queue and QC to courier AWB.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </SpotlightCard>
        </Reveal>
      </section>
    </div>
  );
}
