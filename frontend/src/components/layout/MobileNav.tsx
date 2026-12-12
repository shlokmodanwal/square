"use client";

import { ArrowUpRight, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Sheet } from "@/components/ui/sheet";
import { useAuthSession } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const MOBILE_LINKS = [
  { href: "/shop", label: "Archive Shop", index: "01" },
  { href: "/collections/monolith-drop", label: "Limited Capsules", index: "02" },
  { href: "/college-edition", label: "College Edition", index: "03" },
  { href: "/customize", label: "Custom Print Studio", index: "04" },
  { href: "/bulk-orders", label: "Campus Bulk Orders", index: "05" },
  { href: "/cart", label: "Shopping Bag", index: "06" },
  { href: "/orders/track", label: "Track Order", index: "07" },
];

export function MobileNav() {
  const pathname = usePathname();
  const open = useUiStore((s) => s.mobileMenuOpen);
  const setOpen = useUiStore((s) => s.setMobileMenuOpen);
  const setCommandSearchOpen = useUiStore((s) => s.setCommandSearchOpen);
  const { isAuthenticated, user } = useAuthSession();

  return (
    <Sheet
      open={open}
      onClose={() => setOpen(false)}
      side="left"
      title="SQUARE · INDEX"
    >
      <div className="flex min-h-full flex-col justify-between gap-6 p-5 sm:p-6">
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setCommandSearchOpen(true);
            }}
            className="flex h-11 w-full items-center gap-3 border border-square-primary/20 bg-square-card/60 px-3.5 text-left text-xs text-square-secondary transition-colors hover:border-square-primary hover:text-square-primary"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span>Search drops, GSM, campuses...</span>
          </button>

          <nav className="divide-y divide-square-primary/12" aria-label="Mobile Navigation">
            {MOBILE_LINKS.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "group flex min-h-[52px] items-center justify-between py-3 transition-colors",
                    active
                      ? "text-square-primary"
                      : "text-square-secondary hover:text-square-primary"
                  )}
                >
                  <div className="flex items-baseline gap-4">
                    <span
                      className={cn(
                        "font-mono text-[11px]",
                        active ? "font-bold text-square-primary" : "text-square-secondary"
                      )}
                    >
                      {item.index}
                    </span>
                    <span
                      className={cn(
                        "font-display text-lg tracking-tight",
                        active ? "font-semibold underline underline-offset-4" : "font-medium"
                      )}
                    >
                      {item.label}
                    </span>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-square-secondary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-square-primary" />
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-square-primary/12 pt-5">
          <Link
            href="/customize"
            onClick={() => setOpen(false)}
            className="flex items-center justify-between border border-square-primary bg-square-ink px-4 py-3 text-square-bg"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-square-accent" />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
                Design Custom Tee
              </span>
            </div>
            <ArrowUpRight className="h-4 w-4 text-square-accent" />
          </Link>

          {isAuthenticated ? (
            <Link
              href="/account/orders"
              onClick={() => setOpen(false)}
              className="flex h-11 w-full items-center justify-center border border-square-primary/15 font-mono text-[11px] uppercase tracking-[0.16em] text-square-secondary transition-colors hover:border-square-primary hover:text-square-primary"
            >
              My Orders &amp; Designs
            </Link>
          ) : null}
          <Link
            href={isAuthenticated ? "/account" : "/login"}
            onClick={() => setOpen(false)}
            className="flex h-11 w-full items-center justify-center border border-square-primary/25 font-mono text-xs uppercase tracking-[0.16em] text-square-primary transition-colors hover:bg-square-primary hover:text-square-bg"
          >
            {isAuthenticated && user ? `${user.full_name} · Account` : "Sign In / Register"}
          </Link>
        </div>
      </div>
    </Sheet>
  );
}
