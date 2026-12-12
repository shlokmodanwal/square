"use client";

import {
  Bell,
  LogOut,
  MapPin,
  Package,
  Palette,
  Shield,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { CartDrawer } from "@/components/layout/CartDrawer";
import { CommandSearch } from "@/components/layout/CommandSearch";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileNav } from "@/components/layout/MobileNav";
import { Navbar } from "@/components/layout/Navbar";
import { Toaster } from "@/components/layout/Toaster";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthSession, useLogout } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const ACCOUNT_LINKS = [
  { href: "/account", label: "Profile", fullLabel: "Profile & Security", icon: User },
  { href: "/account/orders", label: "Orders", fullLabel: "Orders", icon: Package },
  { href: "/account/designs", label: "Designs", fullLabel: "Saved Designs", icon: Palette },
  { href: "/account/addresses", label: "Addresses", fullLabel: "Addresses", icon: MapPin },
  { href: "/account/notifications", label: "Inbox", fullLabel: "Notifications", icon: Bell },
];

export default function AccountLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isHydrated } = useAuthSession();
  const logoutMutation = useLogout();
  const signingOutRef = useRef(false);

  useEffect(() => {
    if (
      isHydrated &&
      !isAuthenticated &&
      !signingOutRef.current &&
      !logoutMutation.isPending
    ) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [
    isHydrated,
    isAuthenticated,
    logoutMutation.isPending,
    pathname,
    router,
  ]);

  const adminHref =
    user?.role === "designer_reviewer" ? "/admin/custom-designs" : "/admin";
  const isStaff =
    user && ["admin", "super_admin", "designer_reviewer"].includes(user.role);

  const handleSignOut = () => {
    signingOutRef.current = true;
    logoutMutation.mutate(undefined, {
      onSettled: () => router.replace("/"),
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-square-bg text-square-primary">
      <Navbar />
      <MobileNav />
      <CommandSearch />
      <CartDrawer />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-8 sm:px-6 lg:px-8 lg:py-10">
        {!isHydrated || !isAuthenticated || !user ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <Skeleton className="h-72 lg:col-span-3" />
            <Skeleton className="h-96 lg:col-span-9" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-10">
            {/* Mobile Compact Member Strip & Horizontal Pill Rail */}
            <div className="min-w-0 space-y-3 lg:hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-square-primary/12 bg-square-card p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="accent">
                      {user.role.replace("_", " ")}
                    </Badge>
                    <Badge variant={user.is_verified ? "default" : "outline"}>
                      {user.is_verified ? "Verified" : "Unverified"}
                    </Badge>
                  </div>
                  <h2 className="mt-1.5 truncate font-display text-lg font-bold">
                    {user.full_name}
                  </h2>
                  <p className="truncate text-xs text-square-secondary">
                    {user.email}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isStaff ? (
                    <Link
                      href={adminHref}
                      className="inline-flex h-10 items-center gap-1.5 rounded-[2px] border border-square-primary/20 bg-square-accent/40 px-3 text-xs font-semibold text-square-primary"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      Console
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    disabled={logoutMutation.isPending}
                    onClick={handleSignOut}
                    aria-label="Sign out"
                    className="inline-flex h-10 items-center gap-1.5 rounded-[2px] border border-square-primary/15 bg-square-bg px-3 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>

              <nav
                aria-label="Account Sections"
                className="no-scrollbar flex gap-2 overflow-x-auto pb-1"
              >
                {ACCOUNT_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    (item.href !== "/account" &&
                      pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-[2px] border px-3.5 text-xs font-medium transition-colors",
                        active
                          ? "border-square-primary bg-square-primary text-square-bg"
                          : "border-square-primary/15 bg-square-bg text-square-primary"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Desktop Sidebar Rail */}
            <aside className="hidden space-y-4 lg:col-span-3 lg:block">
              <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="accent">{user.role.replace("_", " ")}</Badge>
                  <Badge variant={user.is_verified ? "default" : "outline"}>
                    {user.is_verified ? "Verified" : "Unverified"}
                  </Badge>
                </div>
                <h2 className="mt-3 font-display text-xl font-bold">
                  {user.full_name}
                </h2>
                <p className="truncate text-xs text-square-secondary">
                  {user.email}
                </p>
              </div>

              <nav className="space-y-1.5" aria-label="Account Sections">
                {ACCOUNT_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    (item.href !== "/account" &&
                      pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-[2px] px-4 py-3 text-sm font-medium transition-colors",
                        active
                          ? "bg-square-primary text-square-bg"
                          : "border border-square-primary/10 bg-square-bg text-square-primary hover:bg-square-card"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.fullLabel}</span>
                    </Link>
                  );
                })}

                {isStaff ? (
                  <Link
                    href={adminHref}
                    className="flex items-center gap-3 rounded-[2px] border border-square-primary/20 bg-square-accent/35 px-4 py-3 text-sm font-semibold text-square-primary hover:bg-square-accent/60"
                  >
                    <Shield className="h-4 w-4" />
                    <span>
                      {user.role === "designer_reviewer"
                        ? "Print QA Console"
                        : "Admin Console"}
                    </span>
                  </Link>
                ) : null}

                <button
                  type="button"
                  disabled={logoutMutation.isPending}
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-3 rounded-[2px] border border-square-primary/10 px-4 py-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>
                    {logoutMutation.isPending ? "Signing Out..." : "Sign Out"}
                  </span>
                </button>
              </nav>
            </aside>

            <section className="min-w-0 lg:col-span-9">{children}</section>
          </div>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
      <Toaster />
    </div>
  );
}
