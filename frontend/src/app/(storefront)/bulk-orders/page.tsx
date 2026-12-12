"use client";

import { Calculator, CheckCircle2, Layers, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { BlurText } from "@/components/reactbits/BlurText";
import { CountUp } from "@/components/reactbits/CountUp";
import { Squares } from "@/components/reactbits/Squares";
import { SectionHeader } from "@/components/storefront/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/select";
import { useAuthSession } from "@/hooks/useAuth";
import {
  useAcceptBulkQuote,
  useBulkEstimate,
  useCreateBulkOrder,
  useCustomBlanks,
  useMyBulkOrders,
  useMyCustomDesigns,
} from "@/hooks/useCustomStudio";
import { cn, formatINR } from "@/lib/utils";
import type { SizeCode } from "@/types/common";

const SIZES: SizeCode[] = ["XS", "S", "M", "L", "XL", "XXL"];

const SIZE_PRESETS: { label: string; values: Record<SizeCode, string> }[] = [
  {
    label: "Sample 30",
    values: { XS: "0", S: "5", M: "10", L: "10", XL: "5", XXL: "0" },
  },
  {
    label: "Campus 50",
    values: { XS: "2", S: "8", M: "15", L: "15", XL: "8", XXL: "2" },
  },
  {
    label: "Fest 100",
    values: { XS: "5", S: "15", M: "30", L: "30", XL: "15", XXL: "5" },
  },
  {
    label: "Clear",
    values: { XS: "0", S: "0", M: "0", L: "0", XL: "0", XXL: "0" },
  },
];

function parseSizeQty(raw: string): number {
  const n = Number.parseInt(raw, 10);
  if (Number.isNaN(n)) return 0;
  return Math.min(5000, Math.max(0, n));
}

export default function BulkOrdersPage() {
  const { user, isAuthenticated } = useAuthSession();
  const { data: blanks } = useCustomBlanks();
  const { data: savedDesignsRes } = useMyCustomDesigns();
  const { data: myBulkOrdersRes } = useMyBulkOrders();

  const estimateMutation = useBulkEstimate();
  const createBulkMutation = useCreateBulkOrder();
  const acceptQuoteMutation = useAcceptBulkQuote();

  const [blankProductId, setBlankProductId] = useState("");
  const [customDesignId, setCustomDesignId] = useState("");
  const [printSides, setPrintSides] = useState(1);

  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState(user?.full_name ?? "");
  const [contactEmail, setContactEmail] = useState(user?.email ?? "");
  const [contactPhone, setContactPhone] = useState(user?.phone ?? "");
  const [targetDate, setTargetDate] = useState("");
  const [notes, setNotes] = useState("");

  const [sizeInputs, setSizeInputs] = useState<Record<SizeCode, string>>({
    XS: "0",
    S: "5",
    M: "10",
    L: "10",
    XL: "5",
    XXL: "0",
  });

  // Hydrate contact fields cleanly once AuthHydrator completes
  useEffect(() => {
    if (!user) return;
    setContactName((prev) => prev || user.full_name || "");
    setContactEmail((prev) => prev || user.email || "");
    setContactPhone((prev) => prev || user.phone || "");
  }, [user]);

  const effectiveBlankId = blankProductId || blanks?.[0]?.id || "";

  const sizes = useMemo(() => {
    return SIZES.reduce(
      (acc, sz) => {
        acc[sz] = parseSizeQty(sizeInputs[sz]);
        return acc;
      },
      {} as Record<SizeCode, number>
    );
  }, [sizeInputs]);

  const totalQuantity = Object.values(sizes).reduce((sum, n) => sum + n, 0);
  const estimateInvalidReason =
    totalQuantity < 15
      ? "Minimum bulk quantity is 15 pieces."
      : totalQuantity > 10000
        ? "Maximum single-request quantity is 10,000 pieces."
        : null;

  // Auto-debounce live volume estimate when parameters are valid
  const { mutate: estimateMutate, reset: resetEstimate } = estimateMutation;
  useEffect(() => {
    if (!effectiveBlankId || estimateInvalidReason) {
      resetEstimate();
      return;
    }
    const timer = window.setTimeout(() => {
      estimateMutate({
        blank_product_id: effectiveBlankId,
        total_quantity: totalQuantity,
        print_sides: printSides,
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    effectiveBlankId,
    totalQuantity,
    printSides,
    estimateInvalidReason,
    estimateMutate,
    resetEstimate,
  ]);

  const handleManualEstimate = () => {
    if (!effectiveBlankId || estimateInvalidReason) return;
    estimateMutate({
      blank_product_id: effectiveBlankId,
      total_quantity: totalQuantity,
      print_sides: printSides,
    });
  };

  const adjustSize = (sz: SizeCode, delta: number) => {
    setSizeInputs((prev) => {
      const next = Math.min(5000, Math.max(0, parseSizeQty(prev[sz]) + delta));
      return { ...prev, [sz]: String(next) };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveBlankId || estimateInvalidReason) return;

    const sizeBreakdown: Record<string, number> = {};
    for (const [sz, qty] of Object.entries(sizes)) {
      if (qty > 0) sizeBreakdown[sz] = qty;
    }

    createBulkMutation.mutate(
      {
        organization_name: orgName.trim(),
        contact_name: contactName.trim(),
        contact_email: contactEmail.trim(),
        contact_phone: contactPhone.trim(),
        blank_product_id: effectiveBlankId,
        custom_design_id: customDesignId || null,
        size_breakdown: sizeBreakdown,
        total_quantity: totalQuantity,
        target_delivery_date: targetDate || null,
        notes: notes.trim() || null,
      },
      {
        onSuccess: () => {
          setOrgName("");
          setNotes("");
          setTargetDate("");
        },
      }
    );
  };

  const savedDesigns = savedDesignsRes?.data ?? [];
  const myBulkOrders = myBulkOrdersRes?.data ?? [];

  const blankOptions =
    blanks && blanks.length > 0
      ? blanks.map((b) => ({
          value: b.id,
          label: b.title,
          subLabel: `${formatINR(b.base_price_paise)} retail`,
        }))
      : [{ value: "", label: "Seed a customizable blank first" }];

  const designOptions = [
    { value: "", label: "None (upload / discuss later)" },
    ...savedDesigns.map((d) => ({
      value: d.id,
      label: d.title,
      subLabel: d.approval_status,
    })),
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="relative overflow-hidden border border-square-primary bg-square-ink px-6 py-10 text-square-bg sm:px-12 sm:py-12">
        <div className="pointer-events-none absolute inset-0 z-0 opacity-80">
          <Squares
            direction="diagonal"
            speed={0.14}
            squareSize={54}
            borderColor="rgba(255, 255, 255, 0.045)"
            hoverFillColor="rgba(198, 241, 53, 0.12)"
          />
        </div>
        <div className="relative z-10">
          <Badge variant="accent">Campus Clubs · Fests · Corporate</Badge>
          <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-6xl">
            <BlurText
              animateOnMount
              animateBy="words"
              direction="bottom"
              delay={55}
              segments={[
                { text: "BULK &" },
                {
                  text: "campus",
                  className: "font-serif font-normal italic text-square-bg/75",
                },
                { text: "ORDERS" },
              ]}
            />
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-square-bg/70 sm:text-base">
            Volume discounts up to 35% off starting at 15 pieces. Submit your
            size breakdown, attach a studio design, and track production
            end-to-end.
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:mt-12 lg:grid-cols-12 lg:gap-10">
        <form
          id="bulk-order-form"
          onSubmit={handleSubmit}
          className="space-y-6 rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:p-8 lg:col-span-7"
        >
          <h2 className="font-display text-2xl font-bold">
            Request Official Bulk Quote
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="blk-org">College Club / Organization Name</Label>
              <Input
                id="blk-org"
                required
                minLength={2}
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Mood Indigo Core Team, IIT Bombay"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="blk-cname">Contact Person</Label>
              <Input
                id="blk-cname"
                autoComplete="name"
                required
                minLength={2}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="blk-phone">Phone / WhatsApp</Label>
              <Input
                id="blk-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                minLength={8}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="blk-email">Email</Label>
              <Input
                id="blk-email"
                type="email"
                autoComplete="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="blk-date">Target Delivery Date</Label>
              <Input
                id="blk-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="blk-garment">Blank Garment</Label>
              <DropdownSelect
                id="blk-garment"
                label="Select blank garment"
                value={effectiveBlankId}
                options={blankOptions}
                onChange={setBlankProductId}
              />
            </div>

            {isAuthenticated && savedDesigns.length > 0 ? (
              <div className="space-y-1.5">
                <Label htmlFor="blk-design">
                  Attach Saved Design (Optional)
                </Label>
                <DropdownSelect
                  id="blk-design"
                  label="Select saved studio design"
                  value={customDesignId}
                  options={designOptions}
                  onChange={setCustomDesignId}
                />
              </div>
            ) : null}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Size Breakdown (MOQ 15 · Max 10,000)</Label>
              <Badge variant={estimateInvalidReason ? "outline" : "accent"}>
                Total: {totalQuantity} pcs
              </Badge>
            </div>

            {/* 1-Tap Size Preset Bar */}
            <div className="flex flex-wrap gap-2">
              {SIZE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setSizeInputs(preset.values)}
                  className="min-h-[36px] rounded-[2px] border border-square-primary/20 bg-square-bg px-3 font-mono text-[11px] uppercase tracking-[0.12em] text-square-primary transition-colors hover:border-square-primary hover:bg-square-primary hover:text-square-bg"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {SIZES.map((sz) => (
                <div
                  key={sz}
                  className="rounded-[2px] border border-square-primary/15 bg-square-bg p-2.5 text-center"
                >
                  <label
                    htmlFor={`blk-size-${sz}`}
                    className="block font-mono text-xs font-semibold"
                  >
                    {sz}
                  </label>
                  <input
                    id={`blk-size-${sz}`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={sizeInputs[sz]}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^0-9]/g, "");
                      setSizeInputs((prev) => ({ ...prev, [sz]: cleaned }));
                    }}
                    onBlur={() =>
                      setSizeInputs((prev) => ({
                        ...prev,
                        [sz]: String(parseSizeQty(prev[sz])),
                      }))
                    }
                    className="mt-1.5 h-10 w-full rounded-[2px] border border-square-primary/15 text-center font-mono text-sm tabular-nums focus:border-square-primary focus:outline-none"
                  />
                  <div className="mt-1.5 grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      aria-label={`Decrease ${sz} by 5`}
                      disabled={sizes[sz] === 0}
                      onClick={() => adjustSize(sz, -5)}
                      className="flex h-8 items-center justify-center rounded-[2px] border border-square-primary/15 bg-square-card font-mono text-[11px] font-medium hover:border-square-primary disabled:opacity-35"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Increase ${sz} by 5`}
                      onClick={() => adjustSize(sz, 5)}
                      className="flex h-8 items-center justify-center rounded-[2px] border border-square-primary/15 bg-square-card font-mono text-[11px] font-medium hover:border-square-primary"
                    >
                      +5
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {estimateInvalidReason ? (
              <p className="text-xs text-red-700" role="alert">
                {estimateInvalidReason}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="blk-notes">Print &amp; Delivery Notes</Label>
            <Textarea
              id="blk-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Specify print placement, colourway, or campus fest deadline..."
            />
          </div>

          {createBulkMutation.isError ? (
            <div
              role="alert"
              className="rounded-[2px] border border-red-300 bg-red-100 p-3 text-xs text-red-900"
            >
              {createBulkMutation.error.message}
            </div>
          ) : null}

          <Button
            type="submit"
            variant="accent"
            size="lg"
            className="hidden w-full lg:inline-flex"
            disabled={
              createBulkMutation.isPending ||
              !effectiveBlankId ||
              Boolean(estimateInvalidReason)
            }
          >
            {createBulkMutation.isPending
              ? "Submitting Request..."
              : `Submit Bulk Inquiry (${totalQuantity} pcs)`}
          </Button>

          {createBulkMutation.isSuccess ? (
            <div className="flex items-center gap-2 rounded-[2px] bg-square-primary p-4 text-sm text-square-accent">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Request {createBulkMutation.data.request_number} received!
              </span>
            </div>
          ) : null}
        </form>

        {/* Instant Tier Estimator */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="space-y-5 rounded-[2px] border border-square-primary/15 bg-square-card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              <h2 className="font-display text-xl font-bold">
                Instant Volume Estimator
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-[2px] bg-square-bg p-3">
                <span className="font-mono font-bold">15–49 pcs</span>
                <p className="text-square-secondary">
                  <CountUp from={0} to={12} duration={0.9} suffix="%" /> volume
                  discount
                </p>
              </div>
              <div className="rounded-[2px] bg-square-bg p-3">
                <span className="font-mono font-bold">50–99 pcs</span>
                <p className="text-square-secondary">
                  <CountUp from={0} to={20} duration={0.9} suffix="%" /> volume
                  discount
                </p>
              </div>
              <div className="rounded-[2px] bg-square-bg p-3">
                <span className="font-mono font-bold">100–249 pcs</span>
                <p className="text-square-secondary">
                  <CountUp from={0} to={28} duration={0.9} suffix="%" /> volume
                  discount
                </p>
              </div>
              <div className="rounded-[2px] bg-square-bg p-3">
                <span className="font-mono font-bold">250+ pcs</span>
                <p className="text-square-secondary">
                  <CountUp from={0} to={35} duration={0.9} suffix="%" /> volume
                  discount
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Print Sides</Label>
              <div className="flex gap-2">
                {[1, 2, 3].map((sides) => (
                  <button
                    key={sides}
                    type="button"
                    aria-pressed={printSides === sides}
                    onClick={() => setPrintSides(sides)}
                    className={cn(
                      "min-h-[42px] flex-1 rounded-[2px] border py-2 font-mono text-xs font-medium",
                      printSides === sides
                        ? "border-square-primary bg-square-primary text-square-bg"
                        : "border-square-primary/20 bg-square-bg"
                    )}
                  >
                    {sides} Side{sides > 1 ? "s" : ""}
                  </button>
                ))}
              </div>
            </div>

            {estimateMutation.isError ? (
              <div className="space-y-2">
                <p className="text-xs text-red-700" role="alert">
                  {estimateMutation.error.message}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleManualEstimate}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Retry Estimate
                </Button>
              </div>
            ) : null}

            {estimateMutation.data ? (
              <div className="space-y-2 rounded-[2px] bg-square-primary p-5 text-square-bg">
                <div className="flex justify-between text-xs text-square-bg/75">
                  <span>Volume Tier Savings</span>
                  <span className="font-mono text-square-accent">
                    {estimateMutation.data.discount_percent}% OFF
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Estimated Unit Rate</span>
                  <span className="font-mono font-bold tabular-nums">
                    {formatINR(
                      estimateMutation.data.estimated_unit_price_paise
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-square-bg/15 pt-2 text-base font-bold">
                  <span>Estimated Total ({totalQuantity} pcs)</span>
                  <span className="font-mono tabular-nums text-square-accent">
                    {formatINR(estimateMutation.data.estimated_total_paise)}
                  </span>
                </div>
              </div>
            ) : !estimateInvalidReason && estimateMutation.isPending ? (
              <div className="rounded-[2px] bg-square-primary/90 p-5 text-xs text-square-bg/75">
                Updating live estimate for {totalQuantity} pieces...
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* Authenticated Bulk Orders List */}
      {isAuthenticated && myBulkOrders.length > 0 ? (
        <section className="mt-16 space-y-6">
          <SectionHeader
            eyebrow="Your Requests"
            title="Submitted Bulk Inquiries"
          />
          <div className="grid gap-4 md:grid-cols-2">
            {myBulkOrders.map((req) => (
              <div
                key={req.id}
                className="space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-xs text-square-secondary">
                      {req.request_number}
                    </span>
                    <h3 className="font-display text-lg font-bold break-words">
                      {req.organization_name} ({req.total_quantity} pcs)
                    </h3>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                {req.quotes.map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-square-primary/15 bg-square-bg p-3.5 text-sm"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold">
                        Quote v{q.version} · {formatINR(q.unit_price_paise)}/pc
                      </p>
                      <p className="font-mono text-xs text-square-secondary">
                        Total: {formatINR(q.total_paise)}
                      </p>
                    </div>
                    {q.status === "sent" ? (
                      <Button
                        variant="accent"
                        size="sm"
                        disabled={acceptQuoteMutation.isPending}
                        onClick={() =>
                          acceptQuoteMutation.mutate({
                            requestNumber: req.request_number,
                            quoteId: q.id,
                          })
                        }
                      >
                        Accept Quote
                      </Button>
                    ) : (
                      <Badge variant="outline">{q.status.toUpperCase()}</Badge>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Sticky Mobile Bulk Inquiry Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-square-primary/15 bg-square-bg/95 px-4 py-3 pb-safe backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-square-secondary">
              {totalQuantity} pcs · {printSides} side
              {printSides > 1 ? "s" : ""}
            </p>
            <p className="font-mono text-base font-bold tabular-nums text-square-primary">
              {estimateMutation.data
                ? `${formatINR(estimateMutation.data.estimated_total_paise)} est.`
                : estimateInvalidReason
                  ? "Min 15 pcs"
                  : "Calculating..."}
            </p>
          </div>
          <Button
            type="submit"
            form="bulk-order-form"
            variant="accent"
            size="md"
            disabled={
              createBulkMutation.isPending ||
              !effectiveBlankId ||
              Boolean(estimateInvalidReason)
            }
            className="shrink-0"
          >
            <Plus className="h-4 w-4" />
            {createBulkMutation.isPending ? "Submitting..." : "Submit Inquiry"}
          </Button>
        </div>
      </div>
    </div>
  );
}
