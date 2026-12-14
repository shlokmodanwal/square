"use client";

import Link from "next/link";
import { useEffect } from "react";

import { Button, buttonVariants } from "@/components/ui/button";

export default function StorefrontError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      console.error("Storefront boundary caught error:", error);
    }
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <h2 className="font-display text-3xl font-bold tracking-tight">
        Something went off-grid
      </h2>
      <p className="mt-2 text-sm text-square-secondary">
        We hit a snag loading this view. Try refreshing the section or return to the catalogue.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button variant="default" size="md" onClick={reset}>
          Try Again
        </Button>
        <Link href="/shop" className={buttonVariants({ variant: "outline", size: "md" })}>
          Browse Shop
        </Link>
      </div>
    </div>
  );
}
