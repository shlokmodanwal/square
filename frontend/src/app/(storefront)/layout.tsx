import type { ReactNode } from "react";

import { CartDrawer } from "@/components/layout/CartDrawer";
import { CommandSearch } from "@/components/layout/CommandSearch";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileNav } from "@/components/layout/MobileNav";
import { Navbar } from "@/components/layout/Navbar";
import { Toaster } from "@/components/layout/Toaster";

export default function StorefrontLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-square-bg pb-16 text-square-primary md:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:border focus:border-square-primary focus:bg-square-bg focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:tracking-[0.14em]"
      >
        Skip to content
      </a>
      <Navbar />
      <MobileNav />
      <CommandSearch />
      <CartDrawer />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      <MobileBottomNav />
      <Toaster />
    </div>
  );
}
