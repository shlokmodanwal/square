"use client";

import { ArrowRight, GraduationCap } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { BlurText } from "@/components/reactbits/BlurText";
import { Magnet } from "@/components/reactbits/Magnet";
import { Squares } from "@/components/reactbits/Squares";
import {
  mapApiProductToCard,
  ProductCard,
} from "@/components/storefront/ProductCard";
import { SectionHeader } from "@/components/storefront/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useCollegeDrops,
  useColleges,
  useProducts,
} from "@/hooks/useCatalogue";

export default function CollegeEditionPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCollegeId, setSelectedCollegeId] = useState<string | undefined>(
    undefined
  );
  const [selectedDropSlug, setSelectedDropSlug] = useState<string | undefined>(
    undefined
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const {
    data: colleges,
    isLoading: loadingColleges,
    isError: errorColleges,
    refetch: refetchColleges,
  } = useColleges(debouncedSearch || undefined);

  const { data: drops, isLoading: loadingDrops } = useCollegeDrops();

  const visibleDrops = useMemo(() => {
    if (!drops) return [];
    if (!selectedCollegeId) return drops;
    return drops.filter((d) => d.college_id === selectedCollegeId);
  }, [drops, selectedCollegeId]);

  const effectiveDropSlug = useMemo(() => {
    if (selectedDropSlug) return selectedDropSlug;
    if (selectedCollegeId && visibleDrops.length > 0) {
      return visibleDrops[0]?.slug;
    }
    return undefined;
  }, [selectedCollegeId, selectedDropSlug, visibleDrops]);

  const {
    data: productsRes,
    isLoading: loadingProducts,
    isError: errorProducts,
    refetch: refetchProducts,
  } = useProducts({
    college_drop: effectiveDropSlug,
    page_size: 16,
  });

  const products = productsRes?.data ?? [];

  const handleToggleCollege = (collegeId: string) => {
    const nextCollege =
      selectedCollegeId === collegeId ? undefined : collegeId;
    setSelectedCollegeId(nextCollege);
    setSelectedDropSlug(undefined);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="relative overflow-hidden border border-square-primary bg-square-ink px-6 py-10 text-square-bg sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute inset-0 z-0 opacity-80">
          <Squares
            direction="diagonal"
            speed={0.14}
            squareSize={54}
            borderColor="rgba(255, 255, 255, 0.045)"
            hoverFillColor="rgba(198, 241, 53, 0.12)"
          />
        </div>
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end lg:gap-8">
          <div className="space-y-4">
            <Badge variant="accent">Campus Capsules</Badge>
            <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-6xl">
              <BlurText
                animateOnMount
                animateBy="words"
                direction="bottom"
                delay={60}
                segments={[
                  { text: "COLLEGE" },
                  {
                    text: "edition",
                    className: "font-serif font-normal italic text-square-bg/75",
                  },
                ]}
              />
            </h1>
            <p className="max-w-xl text-sm text-square-bg/75 sm:text-base">
              Official campus merchandise drops, fest capsules, and club batch
              editions built on heavyweight 240 GSM oversized silhouettes.
            </p>
          </div>
          <Magnet padding={40} magnetStrength={5}>
            <Link
              href="/bulk-orders"
              className={buttonVariants({ variant: "accent", size: "lg" })}
            >
              <span>Launch a Campus Drop</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Magnet>
        </div>
      </div>

      {/* Campus Directory: Horizontal snap rail on mobile */}
      <section className="mt-10 space-y-5 sm:mt-14 sm:space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-square-secondary">
              Partner Campuses
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
              Verified Colleges
            </h2>
          </div>
          <Input
            aria-label="Search partner colleges"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search college or code (e.g. IITB)..."
            className="sm:max-w-xs"
          />
        </div>

        {loadingColleges ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-28" />
            ))}
          </div>
        ) : errorColleges ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-square-primary/12 bg-square-card p-6 text-sm text-square-secondary">
            <span>Unable to load partner campuses right now.</span>
            <Button variant="outline" size="sm" onClick={() => refetchColleges()}>
              Retry
            </Button>
          </div>
        ) : colleges && colleges.length > 0 ? (
          <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-4">
            {colleges.map((college) => {
              const active = selectedCollegeId === college.id;
              return (
                <button
                  key={college.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleCollege(college.id)}
                  className={`flex min-w-[235px] shrink-0 snap-start items-start justify-between rounded-[2px] border p-5 text-left transition-colors sm:min-w-0 ${
                    active
                      ? "border-square-primary bg-square-primary text-square-bg"
                      : "border-square-primary/12 bg-square-card hover:border-square-primary/40"
                  }`}
                >
                  <div>
                    <Badge variant={active ? "accent" : "default"}>
                      {college.short_code}
                    </Badge>
                    <h3 className="mt-2.5 font-display text-base font-semibold">
                      {college.name}
                    </h3>
                    <p
                      className={`mt-0.5 text-xs ${
                        active ? "text-square-bg/75" : "text-square-secondary"
                      }`}
                    >
                      {college.city}, {college.state}
                    </p>
                  </div>
                  <GraduationCap
                    className={`h-5 w-5 shrink-0 ${
                      active ? "text-square-accent" : "text-square-secondary"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-6 text-sm text-square-secondary">
            No partner campuses matched your search. Want to bring SQUARE to
            your campus?{" "}
            <Link href="/bulk-orders" className="font-semibold underline">
              Request a campus drop
            </Link>
            .
          </div>
        )}
      </section>

      {/* Active Drops Filter */}
      <section className="mt-12 space-y-6 sm:mt-14">
        <SectionHeader
          eyebrow="Active Capsules"
          title="Campus Drop Lineup"
          description="Select a campus or drop capsule to filter campus-exclusive pieces."
        />

        {!loadingDrops && visibleDrops.length > 0 ? (
          <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              aria-pressed={selectedDropSlug === undefined && !selectedCollegeId}
              onClick={() => {
                setSelectedCollegeId(undefined);
                setSelectedDropSlug(undefined);
              }}
              className={`min-h-[40px] shrink-0 snap-start rounded-[2px] px-4 py-2 text-xs font-medium transition-colors sm:min-h-[36px] ${
                selectedDropSlug === undefined && !selectedCollegeId
                  ? "bg-square-primary text-square-bg"
                  : "border border-square-primary/20 bg-square-bg"
              }`}
            >
              All Drops
            </button>
            {visibleDrops.map((drop) => {
              const active = effectiveDropSlug === drop.slug;
              return (
                <button
                  key={drop.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setSelectedDropSlug(
                      selectedDropSlug === drop.slug ? undefined : drop.slug
                    )
                  }
                  className={`min-h-[40px] shrink-0 snap-start rounded-[2px] px-4 py-2 text-xs font-medium transition-colors sm:min-h-[36px] ${
                    active
                      ? "bg-square-primary text-square-bg"
                      : "border border-square-primary/20 bg-square-bg hover:border-square-primary"
                  }`}
                >
                  {drop.title}
                  {drop.batch_year ? ` · '${String(drop.batch_year).slice(-2)}` : ""}
                </button>
              );
            })}
          </div>
        ) : null}

        {loadingProducts ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="aspect-[4/5]" />
            ))}
          </div>
        ) : errorProducts ? (
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center text-sm text-square-secondary">
            <p>Could not load campus drop pieces right now.</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => refetchProducts()}
            >
              Retry
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center text-sm text-square-secondary">
            <p>
              {selectedCollegeId && visibleDrops.length === 0
                ? "No active drop capsule is published for this campus yet."
                : "No live campus drop items published yet."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {selectedCollegeId || selectedDropSlug ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedCollegeId(undefined);
                    setSelectedDropSlug(undefined);
                  }}
                >
                  Reset Campus Filter
                </Button>
              ) : null}
              <Link
                href="/shop"
                className={buttonVariants({ variant: "default", size: "sm" })}
              >
                Browse Full Archive
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={mapApiProductToCard(product)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
