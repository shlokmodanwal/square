"use client";

import { StaggerGrid, StaggerItem } from "@/components/motion/Reveal";
import {
  mapApiProductToCard,
  ProductCard,
  type ProductCardData,
} from "@/components/storefront/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";
import { useProducts } from "@/hooks/useCatalogue";

const FALLBACK_DROPS: ProductCardData[] = [
  {
    id: "preview-monolith-01",
    slug: "monolith-heavy-oversized-tee",
    title: "Monolith 01 Oversized Tee",
    subtitle: "Dropped-shoulder boxy cut",
    pricePaise: 149900,
    compareAtPaise: 189900,
    badge: "Limited Drop",
    gsm: 260,
    graphicLabel: "MONOLITH",
    colors: [
      { name: "Obsidian Black", hex: "#171717" },
      { name: "Ivory Bone", hex: "#F8F7F4" },
    ],
  },
  {
    id: "preview-campus-02",
    slug: "iit-b-founder-campus-tee",
    title: "IIT-B Founder Campus Edition Tee",
    subtitle: "Official College Edition",
    pricePaise: 129900,
    badge: "College Edition",
    gsm: 240,
    graphicLabel: "CAMPUS 26",
    colors: [
      { name: "Obsidian Black", hex: "#171717" },
      { name: "Ivory Bone", hex: "#F8F7F4" },
    ],
  },
  {
    id: "preview-blank-03",
    slug: "studio-heavyweight-blank",
    title: "Studio Heavyweight Custom Blank",
    subtitle: "Print-ready French Terry",
    pricePaise: 99900,
    badge: "Print Blank",
    gsm: 280,
    graphicLabel: "ATELIER",
    colors: [
      { name: "Obsidian Black", hex: "#171717" },
      { name: "Ivory Bone", hex: "#F8F7F4" },
    ],
  },
];

export function FeaturedDropsGrid() {
  const { data: productsRes, isLoading } = useProducts({
    page_size: 4,
    sort: "newest",
  });

  if (isLoading) {
    return (
      <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-3">
            <Skeleton className="aspect-[4/5] w-full" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        ))}
      </div>
    );
  }

  const liveProducts = productsRes?.data ?? [];
  const cards: ProductCardData[] =
    liveProducts.length > 0
      ? liveProducts.map(mapApiProductToCard)
      : FALLBACK_DROPS;

  return (
    <StaggerGrid
      className={
        cards.length === 3
          ? "mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3"
          : "mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4"
      }
    >
      {cards.map((product) => (
        <StaggerItem key={product.id}>
          <ProductCard product={product} />
        </StaggerItem>
      ))}
    </StaggerGrid>
  );
}
