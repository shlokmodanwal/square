"use client";

import { Menu, Search, ShoppingBag, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuthSession } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

const LEFT_LINKS = [
  { href: "/shop", label: "Archive" },
  { href: "/collections/monolith-drop", label: "Capsules" },
  { href: "/college-edition", label: "College Edition" },
];

const RIGHT_LINKS = [
  { href: "/customize", label: "Print Studio" },
  { href: "/bulk-orders", label: "Bulk" },
];

export function Navbar() {
  const pathname = usePathname();
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);
  const mobileMenuOpen = useUiStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useUiStore((s) => s.setMobileMenuOpen);
  const setCommandSearchOpen = useUiStore((s) => s.setCommandSearchOpen);
  const { user, isAuthenticated } = useAuthSession();
  const previewCount = useCartStore((s) =>
    s.items.reduce((acc, item) => acc + item.quantity, 0)
  );
  const { data: liveCart, isError: cartError } = useCart();

  const usePreview =
    Boolean(cartError) ||
    !liveCart ||
    (liveCart.item_count === 0 && previewCount > 0);
  const totalCount = usePreview ? previewCount : liveCart.item_count;

  const renderNavLink = (link: { href: string; label: string }) => {
    const active =
      pathname === link.href ||
      (link.href !== "/" && pathname.startsWith(link.href));

    return (
      <Link
        key={link.href}
        href={link.href}
        className={cn(
          "group relative py-1 font-mono text-[11px] uppercase tracking-[0.18em] transition-colors",
          active
            ? "text-square-primary"
            : "text-square-secondary hover:text-square-primary"
        )}
      >
        <span>{link.label}</span>
        <span
          className={cn(
            "absolute bottom-0 left-0 h-px w-full origin-left bg-square-primary transition-transform duration-300 ease-out",
            active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
          )}
        />
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-square-primary/12 bg-square-bg/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:grid lg:grid-cols-3 lg:px-8">
        {/* Left Navigation */}
        <div className="flex items-center gap-1.5 sm:gap-4">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center border border-square-primary/15 text-square-primary transition-colors hover:bg-square-primary hover:text-square-bg lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setCommandSearchOpen(true)}
            aria-label="Search SQUARE archive"
            className="inline-flex h-10 w-10 items-center justify-center border border-square-primary/15 text-square-primary transition-colors hover:bg-square-card lg:hidden"
          >
            <Search className="h-4 w-4" />
          </button>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Left Primary">
            {LEFT_LINKS.map(renderNavLink)}
          </nav>
        </div>

        {/* Centered Architectural Wordmark */}
        <div className="flex justify-center">
          <Link
            href="/"
            className="group flex items-center gap-2 font-display text-base font-bold tracking-[0.2em] text-square-primary sm:gap-2.5 sm:text-xl sm:tracking-[0.22em]"
          >
            <span className="inline-block h-2.5 w-2.5 bg-square-primary transition-transform duration-300 group-hover:rotate-90" />
            <span>SQUARE</span>
          </Link>
        </div>

        {/* Right Actions */}
        <div className="flex items-center justify-end gap-4 xl:gap-6">
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Right Primary">
            {RIGHT_LINKS.map(renderNavLink)}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCommandSearchOpen(true)}
              aria-label="Open quick search"
              className="hidden h-10 items-center gap-2 border border-square-primary/15 px-3 font-mono text-[11px] uppercase tracking-[0.14em] text-square-secondary transition-colors hover:border-square-primary hover:text-square-primary lg:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden xl:inline text-[10px] opacity-70">⌘K</span>
            </button>

            <Link
              href={isAuthenticated ? "/account" : "/login"}
              aria-label={isAuthenticated ? "Customer account" : "Sign in"}
              className="inline-flex h-10 w-10 items-center justify-center gap-1.5 border border-square-primary/15 font-mono text-[11px] uppercase tracking-[0.14em] text-square-primary transition-colors hover:bg-square-card sm:w-auto sm:px-3"
            >
              <User className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {isAuthenticated && user
                  ? user.full_name.split(" ")[0]
                  : "Account"}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label="Open shopping bag"
              className="inline-flex h-10 items-center gap-1.5 bg-square-primary px-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-square-bg transition-colors hover:bg-square-secondary sm:gap-2 sm:px-3.5"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Bag</span>
              <span
                className={cn(
                  "tabular-nums",
                  totalCount > 0 ? "text-square-accent" : "text-square-bg/70"
                )}
              >
                ({totalCount})
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
