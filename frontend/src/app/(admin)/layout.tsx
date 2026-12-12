"use client";

import {
  ArrowLeft,
  BarChart3,
  Boxes,
  LayoutDashboard,
  Layers,
  PackageCheck,
  Palette,
  Shirt,
  Tag,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { Toaster } from "@/components/layout/Toaster";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, reviewerAllowed: false },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, reviewerAllowed: false },
  { href: "/admin/products", label: "Products", icon: Shirt, reviewerAllowed: false },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, reviewerAllowed: false },
  { href: "/admin/orders", label: "Orders", icon: PackageCheck, reviewerAllowed: false },
  { href: "/admin/custom-designs", label: "Design QA", icon: Palette, reviewerAllowed: true },
  { href: "/admin/bulk-orders", label: "Bulk Orders", icon: Layers, reviewerAllowed: false },
  { href: "/admin/customers", label: "Customers", icon: Users, reviewerAllowed: false },
  { href: "/admin/discounts", label: "Discounts", icon: Tag, reviewerAllowed: false },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isHydrated } = useAuthSession();

  const isStaff =
    Boolean(user) &&
    ["admin", "super_admin", "designer_reviewer"].includes(user!.role);
  const isReviewerOnly = user?.role === "designer_reviewer";

  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (!isStaff) {
      router.replace("/account");
    } else if (isReviewerOnly && pathname !== "/admin/custom-designs") {
      router.replace("/admin/custom-designs");
    }
  }, [isHydrated, isAuthenticated, isStaff, isReviewerOnly, pathname, router]);

  const visibleNav = ADMIN_NAV.filter((item) =>
    isReviewerOnly ? item.reviewerAllowed : true
  );
  const homeHref = isReviewerOnly ? "/admin/custom-designs" : "/admin";

  return (
    <div className="min-h-screen bg-square-bg text-square-primary">
      <header className="sticky top-0 z-40 border-b border-square-primary/15 bg-square-primary text-square-bg">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Link
              href={homeHref}
              className="flex min-h-[40px] shrink-0 items-center gap-2 font-display text-base font-bold tracking-tight sm:text-lg"
            >
              <span className="inline-block h-3 w-3 bg-square-accent" />
              <span>SQUARE OPS</span>
            </Link>
            {user ? (
              <Badge variant="accent" className="hidden xs:inline-flex">
                {user.role.replace("_", " ")}
              </Badge>
            ) : null}
          </div>

          <Link
            href="/"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-square-bg/80 transition-colors hover:text-square-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Storefront
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:py-8 lg:px-8">
        {!isHydrated ||
        !isStaff ||
        (isReviewerOnly && pathname !== "/admin/custom-designs") ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <Skeleton className="h-96 lg:col-span-3" />
            <Skeleton className="h-96 lg:col-span-9" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
            <aside className="min-w-0 lg:col-span-3">
              <nav
                className="no-scrollbar flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:pb-0"
                aria-label="Admin Navigation"
              >
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-[42px] shrink-0 items-center gap-2.5 rounded-[2px] px-3.5 py-2.5 text-xs font-medium transition-colors sm:px-4 sm:text-sm",
                        active
                          ? "bg-square-primary text-square-bg"
                          : "border border-square-primary/10 bg-square-card/60 text-square-primary hover:bg-square-card"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </aside>

            <main className="min-w-0 lg:col-span-9">{children}</main>
          </div>
        )}
      </div>
      <Toaster />
    </div>
  );
}
