"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useMountedReducedMotion } from "@/components/reactbits/usePrefersReducedMotion";
import { Badge } from "@/components/ui/badge";
import { useProducts } from "@/hooks/useCatalogue";
import { formatINR } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const TRENDING_QUERIES = [
  "Oversized",
  "260 GSM",
  "IITB",
  "Monolith",
  "Custom Blank",
];

const QUICK_ROUTES = [
  { label: "All Archive Drops", href: "/shop" },
  { label: "College Edition Portals", href: "/college-edition" },
  { label: "Custom Print Studio", href: "/customize" },
  { label: "Campus Bulk Desk", href: "/bulk-orders" },
];

export function CommandSearch() {
  const open = useUiStore((s) => s.commandSearchOpen);
  const setOpen = useUiStore((s) => s.setCommandSearchOpen);
  const router = useRouter();
  const reduced = useMountedReducedMotion();

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!open);
      } else if (event.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  const { data: resultsRes, isFetching } = useProducts({
    q: debouncedQuery || undefined,
    page_size: 6,
  });

  const results = resultsRes?.data ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    setOpen(false);
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  };

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-[55] flex items-start justify-center p-3 pt-14 sm:p-6 sm:pt-20"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Search"
        >
          <motion.div
            initial={{ opacity: reduced ? 1 : 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: reduced ? 0 : 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-square-ink/60 backdrop-blur-[4px]"
          />

          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-2xl overflow-hidden border border-square-primary bg-square-bg shadow-2xl"
          >
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-3 border-b border-square-primary/14 px-4 py-3.5 sm:px-5"
            >
              <Search className="h-4 w-4 shrink-0 text-square-secondary" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tees, campus drops, GSM weights..."
                aria-label="Search archive pieces"
                className="h-9 flex-1 bg-transparent text-sm text-square-primary placeholder:text-square-secondary/60 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search query"
                  className="inline-flex h-8 w-8 items-center justify-center text-square-secondary hover:text-square-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close search"
                className="inline-flex h-9 items-center justify-center border border-square-primary/20 px-2.5 font-mono text-[10px] uppercase tracking-wider text-square-secondary hover:bg-square-primary hover:text-square-bg"
              >
                Esc
              </button>
            </form>

            <div className="max-h-[68vh] space-y-5 overflow-y-auto p-4 sm:p-5">
              <div className="space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-square-secondary">
                  Trending Tags
                </p>
                <div className="flex flex-wrap gap-2">
                  {TRENDING_QUERIES.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setQuery(tag)}
                      className="min-h-[36px] border border-square-primary/15 bg-square-card/70 px-3 font-mono text-[11px] text-square-primary transition-colors hover:border-square-primary hover:bg-square-primary hover:text-square-bg"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-square-secondary">
                    {debouncedQuery
                      ? `Matches for "${debouncedQuery}"`
                      : "Featured Pieces"}
                  </p>
                  {isFetching ? (
                    <span className="font-mono text-[10px] text-square-secondary">
                      Searching...
                    </span>
                  ) : null}
                </div>

                {results.length === 0 && !isFetching ? (
                  <p className="border border-square-primary/12 bg-square-card/50 p-4 text-xs text-square-secondary">
                    No matching silhouettes found. Try &ldquo;Oversized&rdquo; or
                    open the full archive.
                  </p>
                ) : (
                  <div className="divide-y divide-square-primary/10 border border-square-primary/12">
                    {results.map((product) => (
                      <Link
                        key={product.id}
                        href={`/products/${product.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex min-h-[56px] items-center justify-between gap-3 bg-square-bg px-3.5 py-2.5 transition-colors hover:bg-square-card/75"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-display text-sm font-semibold">
                              {product.title}
                            </p>
                            {product.is_customizable_blank ? (
                              <Badge variant="accent">Blank</Badge>
                            ) : null}
                          </div>
                          <p className="font-mono text-[11px] uppercase tracking-wider text-square-secondary">
                            {product.fit_type}
                            {product.fabric_gsm ? ` · ${product.fabric_gsm} GSM` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-xs font-semibold tabular-nums">
                            {formatINR(product.base_price_paise)}
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-square-secondary" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-square-primary/12 pt-4">
                <div className="grid gap-2 sm:grid-cols-2">
                  {QUICK_ROUTES.map((route) => (
                    <Link
                      key={route.href}
                      href={route.href}
                      onClick={() => setOpen(false)}
                      className="flex min-h-[42px] items-center justify-between border border-square-primary/12 bg-square-card/50 px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider text-square-primary transition-colors hover:border-square-primary"
                    >
                      <span>{route.label}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
