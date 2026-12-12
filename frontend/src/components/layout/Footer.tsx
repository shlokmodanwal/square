"use client";

import { ArrowRight, ArrowUp, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useUiStore } from "@/stores/ui-store";

const FOOTER_COLUMNS = [
  {
    heading: "Archive",
    links: [
      { label: "All Pieces", href: "/shop" },
      { label: "Oversized Silhouettes", href: "/shop?fit=oversized" },
      { label: "Monolith Capsule", href: "/collections/monolith-drop" },
      { label: "College Edition", href: "/college-edition" },
    ],
  },
  {
    heading: "Print Atelier",
    links: [
      { label: "Custom Studio", href: "/customize" },
      { label: "Campus Bulk Orders", href: "/bulk-orders" },
      { label: "Saved Designs", href: "/account/designs" },
      { label: "280 GSM Blanks", href: "/shop?customizable_only=true" },
    ],
  },
  {
    heading: "Client Care",
    links: [
      { label: "Track Order", href: "/orders/track" },
      { label: "Order History", href: "/account/orders" },
      { label: "Shipping Book", href: "/account/addresses" },
      { label: "Member Profile", href: "/account" },
    ],
  },
];

export function Footer() {
  const [email, setEmail] = useState("");
  const [savedEmail, setSavedEmail] = useState<string | null>(null);
  const [year, setYear] = useState(2026);
  const addToast = useUiStore((s) => s.addToast);

  useEffect(() => {
    setYear(new Date().getFullYear());
    try {
      const saved = window.localStorage.getItem("square-dispatch-email");
      if (saved) setSavedEmail(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleDispatchJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned) return;
    try {
      window.localStorage.setItem("square-dispatch-email", cleaned);
    } catch {
      // ignore storage errors
    }
    setSavedEmail(cleaned);
    addToast({
      title: "Drop Preference Saved",
      description: `${cleaned} noted for upcoming capsule alerts.`,
      tone: "accent",
    });
    setEmail("");
  };

  return (
    <footer className="mt-16 border-t border-square-primary/15 bg-square-ink text-square-bg sm:mt-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Upper Editorial Band */}
        <div className="grid gap-12 border-b border-white/10 py-14 sm:py-16 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="flex items-center gap-2.5 font-display text-lg font-bold tracking-[0.22em]">
              <span className="inline-block h-2.5 w-2.5 bg-square-accent" />
              <span>SQUARE</span>
            </div>

            <p className="max-w-sm font-serif text-2xl leading-snug text-square-bg/90">
              Architectural collegiate garments &amp; custom print craftsmanship,
              milled in heavyweight combed cotton.
            </p>

            <form
              onSubmit={handleDispatchJoin}
              className="max-w-sm space-y-2 pt-2"
            >
              <div className="flex items-center justify-between">
                <label
                  htmlFor="footer-dispatch-email"
                  className="block font-mono text-[10px] uppercase tracking-[0.2em] text-square-bg/65"
                >
                  Capsule Dispatch List
                </label>
                {savedEmail ? (
                  <span className="font-mono text-[10px] text-square-accent">
                    Noted: {savedEmail}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center border-b border-white/25 pb-1 transition-colors focus-within:border-square-accent">
                <input
                  id="footer-dispatch-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    savedEmail
                      ? "Update drop alert email"
                      : "Email for campus drops"
                  }
                  className="h-10 w-full bg-transparent text-sm text-square-bg placeholder:text-square-bg/50 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Join drop list"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-square-bg/80 transition-colors hover:text-square-accent"
                >
                  {savedEmail && !email ? (
                    <Check className="h-4 w-4 text-square-accent" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 sm:gap-10 lg:col-span-7 lg:pl-8">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading} className="space-y-4">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-square-bg/65">
                  {col.heading}
                </h3>
                <ul className="space-y-1.5 text-sm">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-[36px] items-center text-square-bg/85 transition-colors hover:text-square-accent"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Lower Legal & Watermark Band */}
        <div className="flex flex-col items-start justify-between gap-4 py-8 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.16em] text-square-bg/65">
            <span>© {year} SQUARE ATELIER</span>
            <span>·</span>
            <span>240–280 GSM</span>
            <span>·</span>
            <span>RAZORPAY SECURED</span>
          </div>

          <div className="flex items-center gap-5">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-square-bg/65">
              MUMBAI · BENGALURU · NEW DELHI
            </span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Back to top"
              className="inline-flex h-9 items-center gap-1 border border-white/20 px-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-square-bg/80 transition-colors hover:border-square-accent hover:text-square-accent"
            >
              <span>Top</span>
              <ArrowUp className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="overflow-hidden border-t border-white/10 pt-4">
          <p className="select-none text-center font-display text-[15vw] font-bold leading-[0.82] tracking-tighter text-square-bg/[0.06] sm:text-[11vw]">
            SQUARE
          </p>
        </div>
      </div>
    </footer>
  );
}
