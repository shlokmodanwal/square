"use client";

import {
  GraduationCap,
  LayoutGrid,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useCart } from "@/hooks/useCart";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

export function MobileBottomNav() {
  const pathname = usePathname();
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);
  const { data: liveCart, isError: cartError } = useCart();
  const previewCount = useCartStore((s) =>
    s.items.reduce((acc, item) => acc + item.quantity, 0)
  );

  // Hide on pages that have dedicated sticky thumb action bars (PDP, Customize, Checkout, Cart)
  const hasDedicatedBottomBar =
    pathname.startsWith("/products/") ||
    pathname.startsWith("/customize") ||
    pathname.startsWith("/checkout") ||
    pathname === "/cart";

  if (hasDedicatedBottomBar) return null;

  const usePreview =
    Boolean(cartError) ||
    !liveCart ||
    (liveCart.item_count === 0 && previewCount > 0);
  const totalCount = usePreview ? previewCount : liveCart.item_count;

  const navItems = [
    {
      href: "/shop",
      label: "Archive",
      icon: LayoutGrid,
      active: pathname.startsWith("/shop") || pathname.startsWith("/collections"),
    },
    {
      href: "/college-edition",
      label: "College",
      icon: GraduationCap,
      active: pathname.startsWith("/college-edition"),
    },
    {
      href: "/customize",
      label: "Studio",
      icon: Sparkles,
      active: pathname.startsWith("/customize"),
      accent: true,
    },
  ];

  return (
    <nav
      aria-label="Mobile quick actions"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-square-primary/15 bg-square-bg/95 backdrop-blur-md pb-safe md:hidden"
    >
      <div className="grid grid-cols-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[52px] flex-col items-center justify-center gap-1 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors",
                item.active
                  ? "font-semibold text-square-primary"
                  : "text-square-secondary"
              )}
            >
              <span className="relative">
                <Icon
                  className={cn(
                    "h-4 w-4",
                    item.accent && "text-square-primary"
                  )}
                />
                {item.accent ? (
                  <span className="absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full bg-square-accent ring-1 ring-square-primary" />
                ) : null}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setCartDrawerOpen(true)}
          className="flex min-h-[52px] flex-col items-center justify-center gap-1 px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-square-primary"
        >
          <span className="relative">
            <ShoppingBag className="h-4 w-4" />
            {totalCount > 0 ? (
              <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-square-accent px-1 font-mono text-[9px] font-bold text-square-primary ring-1 ring-square-primary">
                {totalCount}
              </span>
            ) : null}
          </span>
          <span>Bag</span>
        </button>
      </div>
    </nav>
  );
}
