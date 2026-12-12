import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Toaster } from "@/components/layout/Toaster";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-square-bg text-square-primary">
      <header className="border-b border-square-primary/12 px-4 py-3 sm:px-8 sm:py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link
            href="/"
            className="flex min-h-[40px] items-center gap-2 font-display text-xl font-bold tracking-tighter"
          >
            <span className="inline-block h-3.5 w-3.5 bg-square-primary" />
            <span>SQUARE</span>
          </Link>

          <Link
            href="/shop"
            className="inline-flex min-h-[40px] items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-square-secondary transition-colors hover:text-square-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden xs:inline">Back to </span>Storefront
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-8 sm:items-center sm:py-12">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <Toaster />
    </div>
  );
}
