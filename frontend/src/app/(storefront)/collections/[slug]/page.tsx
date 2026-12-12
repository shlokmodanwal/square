"use client";

import Link from "next/link";
import { use } from "react";

import { BlurText } from "@/components/reactbits/BlurText";
import { Squares } from "@/components/reactbits/Squares";
import {
  mapApiProductToCard,
  ProductCard,
} from "@/components/storefront/ProductCard";
import { SectionHeader } from "@/components/storefront/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCollection, useProducts } from "@/hooks/useCatalogue";

export default function CollectionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const {
    data: collection,
    isLoading: loadingCol,
    isError: errorCol,
    refetch: refetchCol,
  } = useCollection(slug);
  const {
    data: productsRes,
    isLoading: loadingProducts,
    isError: errorProducts,
    refetch: refetchProducts,
  } = useProducts({
    collection: slug,
    page_size: 24,
  });

  const products = productsRes?.data ?? [];

  if (!loadingCol && (errorCol || !collection)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <Badge variant="outline">Unavailable</Badge>
        <h1 className="mt-4 font-display text-3xl font-bold">
          Collection not found
        </h1>
        <p className="mt-2 text-sm text-square-secondary">
          This capsule could not be loaded or is no longer active.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="outline" onClick={() => refetchCol()}>
            Retry
          </Button>
          <Link href="/shop" className={buttonVariants({ variant: "default" })}>
            Browse All Pieces
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="mb-4 flex items-center gap-2 font-mono text-xs text-square-secondary">
        <Link href="/shop" className="hover:text-square-primary">
          Archive
        </Link>
        <span>/</span>
        <span className="truncate text-square-primary">
          {collection?.title ?? slug}
        </span>
      </div>

      {loadingCol ? (
        <Skeleton className="h-44 w-full" />
      ) : (
        <div className="relative overflow-hidden border border-square-primary bg-square-ink px-6 py-10 text-square-bg sm:px-12 sm:py-12">
          <div className="pointer-events-none absolute inset-0 z-0 opacity-80">
            <Squares
              direction="diagonal"
              speed={0.14}
              squareSize={54}
              borderColor="rgba(255, 255, 255, 0.045)"
              hoverFillColor="rgba(198, 241, 53, 0.12)"
            />
          </div>
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">
                {collection?.is_limited_drop
                  ? "Limited Capsule Drop"
                  : "Curated Collection"}
              </Badge>
              {!loadingProducts ? (
                <Badge
                  variant="outline"
                  className="border-white/25 text-square-bg"
                >
                  {products.length} piece{products.length === 1 ? "" : "s"}
                </Badge>
              ) : null}
            </div>
            <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-6xl">
              <BlurText
                animateOnMount
                animateBy="words"
                direction="bottom"
                delay={55}
                text={collection?.title ?? ""}
              />
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-square-bg/75 sm:text-base">
              {collection?.description ??
                collection?.subtitle ??
                "Small-batch heavyweight streetwear pieces engineered with signature SQUARE cuts."}
            </p>
          </div>
        </div>
      )}

      <div className="mt-10 sm:mt-12">
        <SectionHeader
          eyebrow="Drop Lineup"
          title="Collection Pieces"
          actionLabel="Explore All"
          actionHref="/shop"
        />

        {loadingProducts ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="aspect-[4/5]" />
            ))}
          </div>
        ) : errorProducts ? (
          <div className="mt-8 rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center text-sm text-square-secondary">
            <p>Unable to load pieces for this collection.</p>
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
          <div className="mt-8 rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center text-sm text-square-secondary">
            <p>No active pieces are currently assigned to this collection.</p>
            <Link
              href="/shop"
              className={`${buttonVariants({ variant: "default", size: "sm" })} mt-5`}
            >
              Browse Full Archive
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-x-5 gap-y-10 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={mapApiProductToCard(product)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
