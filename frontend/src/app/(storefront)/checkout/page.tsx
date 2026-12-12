"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  MapPin,
  ShieldCheck,
  Tag,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

import { SectionHeader } from "@/components/storefront/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAddresses, useAuthSession } from "@/hooks/useAuth";
import { CART_QUERY_KEY, useApplyDiscount, useCart } from "@/hooks/useCart";
import {
  useCheckoutOrder,
  useVerifyRazorpayPayment,
} from "@/hooks/useOrders";
import { applyCartDiscount } from "@/lib/api/cart";
import {
  loadRazorpayScript,
  type RazorpaySuccessPayload,
} from "@/lib/razorpay";
import { cn, formatINR } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";
import type { DiscountPreview } from "@/types/catalogue";
import type { CheckoutResponse } from "@/types/orders";

const FREE_SHIPPING_THRESHOLD = 199900;
const STANDARD_SHIPPING = 9900;

function makeIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `sq_${crypto.randomUUID()}`
    : `sq_${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function CheckoutContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialPromo = searchParams.get("code") ?? "";

  const { user, isAuthenticated } = useAuthSession();
  const {
    data: addresses,
    isLoading: loadingAddresses,
    isError: errorAddresses,
  } = useAddresses();
  const { data: cart, isLoading: cartLoading } = useCart();
  const guestToken = useCartStore((s) => s.guestToken);

  const checkoutMutation = useCheckoutOrder();
  const verifyMutation = useVerifyRazorpayPayment();
  const discountMutation = useApplyDiscount();
  const addToast = useUiStore((s) => s.addToast);

  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [promoCode, setPromoCode] = useState(initialPromo);
  const [appliedDiscount, setAppliedDiscount] =
    useState<DiscountPreview | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [pendingCheckout, setPendingCheckout] =
    useState<CheckoutResponse | null>(null);
  const [unverifiedPayment, setUnverifiedPayment] =
    useState<RazorpaySuccessPayload | null>(null);

  const [addressForm, setAddressForm] = useState({
    recipient_name: user?.full_name ?? "",
    phone: user?.phone ?? "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postal_code: "",
    country: "IN",
  });

  useEffect(() => {
    if (!user) return;
    setAddressForm((prev) => ({
      ...prev,
      recipient_name: prev.recipient_name || user.full_name || "",
      phone: prev.phone || user.phone || "",
    }));
  }, [user]);

  const defaultAddrId = useMemo(() => {
    if (!addresses || addresses.length === 0) return "";
    return (addresses.find((a) => a.is_default) ?? addresses[0])?.id ?? "";
  }, [addresses]);

  const effectiveAddressId = selectedAddressId || defaultAddrId;
  const shouldUseSaved =
    isAuthenticated && Boolean(effectiveAddressId) && !useNewAddress;

  const subtotalPaise = cart?.subtotal_paise ?? 0;

  // Auto-validate incoming ?code= from /cart once live cart is loaded
  useEffect(() => {
    if (!initialPromo || !cart || cart.items.length === 0) return;
    let active = true;
    applyCartDiscount(initialPromo.trim(), guestToken)
      .then((res) => {
        if (active) {
          setAppliedDiscount(res);
          setPromoError(null);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setAppliedDiscount(null);
          setPromoError(err.message);
        }
      });
    return () => {
      active = false;
    };
  }, [initialPromo, cart, guestToken]);

  const discountPaise =
    appliedDiscount &&
    appliedDiscount.code.toUpperCase() === promoCode.trim().toUpperCase()
      ? appliedDiscount.discount_paise
      : 0;
  const afterDiscount = Math.max(0, subtotalPaise - discountPaise);
  const shippingPaise =
    afterDiscount >= FREE_SHIPPING_THRESHOLD || subtotalPaise === 0
      ? 0
      : STANDARD_SHIPPING;
  const estimatedTotal = afterDiscount + shippingPaise;
  const freeShippingRemaining = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD - afterDiscount
  );
  const freeShippingPct = Math.min(
    100,
    Math.round((afterDiscount / FREE_SHIPPING_THRESHOLD) * 100)
  );

  // Compute deterministic fingerprint of checkout inputs so changing address/promo/cart generates a fresh Idempotency-Key
  const checkoutInputsKey = JSON.stringify({
    subtotalPaise,
    itemCount: cart?.item_count ?? 0,
    shouldUseSaved,
    effectiveAddressId,
    guestEmail: guestEmail.trim(),
    promo: promoCode.trim().toUpperCase(),
    addressForm: shouldUseSaved ? null : addressForm,
  });
  const idempotencyRef = useRef<{ inputsKey: string; key: string }>({
    inputsKey: checkoutInputsKey,
    key: makeIdempotencyKey(),
  });
  if (idempotencyRef.current.inputsKey !== checkoutInputsKey) {
    idempotencyRef.current = {
      inputsKey: checkoutInputsKey,
      key: makeIdempotencyKey(),
    };
  }

  const handleApplyPromo = () => {
    setPromoError(null);
    const cleaned = promoCode.trim().toUpperCase();
    if (!cleaned) {
      setAppliedDiscount(null);
      return;
    }
    discountMutation.mutate(cleaned, {
      onSuccess: (res) => {
        setAppliedDiscount(res);
        setPromoCode(res.code);
      },
      onError: (err: Error) => {
        setAppliedDiscount(null);
        setPromoError(err.message);
      },
    });
  };

  const handleVerifyPayment = (rzpResp: RazorpaySuccessPayload) => {
    setUnverifiedPayment(null);
    verifyMutation.mutate(rzpResp, {
      onSuccess: (verified) => {
        setPendingCheckout(null);
        addToast({
          title: "Payment Confirmed",
          description: `Order ${verified.order_number} is now ${verified.order_status.replaceAll("_", " ")}.`,
          tone: "accent",
        });
        if (isAuthenticated) {
          router.push(
            `/account/orders/${encodeURIComponent(verified.order_number)}`
          );
        } else {
          router.push(
            `/orders/track?order=${encodeURIComponent(verified.order_number)}&email=${encodeURIComponent(guestEmail)}`
          );
        }
      },
      onError: (err) => {
        setUnverifiedPayment(rzpResp);
        addToast({
          title: "Signature verification failed",
          description: err.message,
          tone: "error",
        });
      },
    });
  };

  const openRazorpayModal = async (res: CheckoutResponse) => {
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      addToast({
        title: "Razorpay Checkout could not load",
        description: `Order ${res.order.order_number} created — retry opening payment below.`,
        tone: "error",
      });
      return;
    }

    const rzp = new window.Razorpay({
      key: res.payment.razorpay_key_id,
      amount: res.payment.amount_paise,
      currency: res.payment.currency,
      name: "SQUARE",
      description: `Order ${res.order.order_number}`,
      order_id: res.payment.razorpay_order_id,
      prefill: {
        name: user?.full_name ?? addressForm.recipient_name,
        email: user?.email ?? guestEmail,
        contact: user?.phone ?? addressForm.phone,
      },
      theme: { color: "#171717" },
      handler: handleVerifyPayment,
      modal: {
        ondismiss: () => {
          addToast({
            title: "Payment modal closed",
            description: `Order ${res.order.order_number} stock hold remains active for 15 minutes.`,
          });
        },
      },
    });

    rzp.on?.("payment.failed", (failure) => {
      addToast({
        title: "Payment failed",
        description:
          failure.error?.description ?? "Please try another payment method.",
        tone: "error",
      });
    });

    rzp.open();
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = shouldUseSaved
      ? {
          address_id: effectiveAddressId,
          promo_code: promoCode.trim() || undefined,
        }
      : {
          shipping_address: {
            ...addressForm,
            line2: addressForm.line2.trim() || undefined,
          },
          guest_email: isAuthenticated ? undefined : guestEmail.trim(),
          promo_code: promoCode.trim() || undefined,
        };

    checkoutMutation.mutate(
      { payload, idempotencyKey: idempotencyRef.current.key },
      {
        onSuccess: async (res) => {
          setPendingCheckout(res);
          queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
          await openRazorpayModal(res);
        },
        onError: (err) => {
          addToast({
            title: "Checkout failed",
            description: err.message,
            tone: "error",
          });
        },
      }
    );
  };

  const activeStage = pendingCheckout ? 3 : 2;

  const renderOrderSummaryDetails = (promoInputId: string) => (
    <>
      <div className="space-y-3 border-b border-square-primary/12 pb-4">
        {cart?.items.map((item) => (
          <div
            key={item.id}
            className="flex items-start justify-between gap-3 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">
                {item.product_title} × {item.quantity}
              </p>
              <p className="text-xs text-square-secondary">
                {item.color_name} · {item.size}
              </p>
            </div>
            <span className="shrink-0 font-mono font-medium tabular-nums">
              {formatINR(item.line_total_paise)}
            </span>
          </div>
        ))}
      </div>

      {/* Free Express Shipping Meter */}
      <div className="space-y-1.5 border-b border-square-primary/12 pb-4">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-square-primary">
            <Truck className="h-3.5 w-3.5" />
            {freeShippingRemaining === 0
              ? "Unlocked FREE Express Shipping"
              : `Add ${formatINR(freeShippingRemaining)} for FREE shipping`}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-square-secondary">
            {freeShippingPct}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-square-primary/10">
          <div
            className="h-full bg-square-primary transition-all duration-300"
            style={{ width: `${freeShippingPct}%` }}
          />
        </div>
      </div>

      {/* Always-available Promo Code widget */}
      <div className="space-y-2 border-b border-square-primary/12 pb-4">
        <Label htmlFor={promoInputId}>Promo Code (Optional)</Label>
        <div className="flex gap-2">
          <Input
            id={promoInputId}
            value={promoCode}
            onChange={(e) => {
              setPromoCode(e.target.value.toUpperCase());
              if (
                appliedDiscount &&
                e.target.value.trim().toUpperCase() !== appliedDiscount.code
              ) {
                setAppliedDiscount(null);
              }
            }}
            placeholder="CAMPUS20"
          />
          <Button
            type="button"
            variant="outline"
            disabled={discountMutation.isPending}
            onClick={handleApplyPromo}
            className="shrink-0"
          >
            <Tag className="h-3.5 w-3.5" />
            Apply
          </Button>
        </div>
        {promoError ? (
          <p className="text-xs text-red-700" role="alert">
            {promoError}
          </p>
        ) : null}
        {discountPaise > 0 && appliedDiscount ? (
          <p className="font-mono text-xs text-square-primary">
            Applied {appliedDiscount.code} (−{formatINR(discountPaise)})
          </p>
        ) : null}
      </div>

      <div className="space-y-2.5 text-sm">
        <div className="flex justify-between">
          <span className="text-square-secondary">Subtotal</span>
          <span className="font-mono tabular-nums">
            {formatINR(subtotalPaise)}
          </span>
        </div>
        {discountPaise > 0 ? (
          <div className="flex justify-between text-square-primary">
            <span>Promo Discount</span>
            <span className="font-mono font-semibold tabular-nums">
              −{formatINR(discountPaise)}
            </span>
          </div>
        ) : null}
        <div className="flex justify-between">
          <span className="text-square-secondary">Shipping</span>
          <span className="font-mono tabular-nums">
            {shippingPaise === 0 ? "FREE" : formatINR(shippingPaise)}
          </span>
        </div>
        <div className="flex justify-between border-t border-square-primary/12 pt-3 text-base font-bold">
          <span>Total (incl. GST)</span>
          <span className="font-mono text-xl tabular-nums">
            {formatINR(estimatedTotal)}
          </span>
        </div>
      </div>
    </>
  );

  if (cartLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Secure Checkout"
          title="Shipping & Payment"
          actionLabel="Back to Bag"
          actionHref="/cart"
        />
        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <Skeleton className="h-96 lg:col-span-7" />
          <Skeleton className="h-80 lg:col-span-5" />
        </div>
      </div>
    );
  }

  const hasForm = !pendingCheckout && Boolean(cart && cart.items.length > 0);

  return (
    <div
      className={cn(
        "mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8 lg:py-12",
        hasForm ? "pb-28 lg:pb-12" : "pb-12"
      )}
    >
      <SectionHeader
        eyebrow="Secure Checkout"
        title="Shipping & Payment"
        actionLabel="Back to Bag"
        actionHref="/cart"
      />

      {/* 3-Step Visual Progress Stepper */}
      <ol
        aria-label="Checkout progress"
        className="mt-6 grid grid-cols-3 gap-2 rounded-[2px] border border-square-primary/12 bg-square-card p-2.5 sm:p-3"
      >
        <li>
          <Link
            href="/cart"
            className="flex min-h-[40px] items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-xs font-medium text-square-primary hover:bg-square-bg/70"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-square-primary text-[10px] text-square-accent">
              <Check className="h-3 w-3" />
            </span>
            <span className="truncate font-mono uppercase tracking-[0.12em]">
              01 · Bag
            </span>
          </Link>
        </li>
        <li
          aria-current={activeStage === 2 ? "step" : undefined}
          className={cn(
            "flex min-h-[40px] items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-xs font-medium",
            activeStage === 2
              ? "bg-square-primary text-square-bg"
              : "text-square-primary"
          )}
        >
          <span
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold",
              activeStage > 2
                ? "bg-square-primary text-square-accent"
                : "bg-square-accent text-square-primary"
            )}
          >
            {activeStage > 2 ? <Check className="h-3 w-3" /> : "2"}
          </span>
          <span className="truncate font-mono uppercase tracking-[0.12em]">
            02 · Shipping
          </span>
        </li>
        <li
          aria-current={activeStage === 3 ? "step" : undefined}
          className={cn(
            "flex min-h-[40px] items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-xs font-medium",
            activeStage === 3
              ? "bg-square-primary text-square-bg"
              : "text-square-secondary"
          )}
        >
          <span
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold",
              activeStage === 3
                ? "bg-square-accent text-square-primary"
                : "border border-square-primary/25 text-square-secondary"
            )}
          >
            3
          </span>
          <span className="truncate font-mono uppercase tracking-[0.12em]">
            03 · Payment
          </span>
        </li>
      </ol>

      {pendingCheckout ? (
        <div className="mt-8 rounded-[2px] border border-square-primary bg-square-ink p-6 text-square-bg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Badge variant="accent">Payment Pending</Badge>
              <h2 className="mt-2 font-display text-2xl font-bold">
                Order {pendingCheckout.order.order_number} reserved
              </h2>
              <p className="mt-1 text-xs text-square-bg/75">
                Stock hold active for 15 minutes · Total due:{" "}
                <strong className="font-mono text-square-accent">
                  {formatINR(pendingCheckout.order.total_paise)}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {unverifiedPayment ? (
                <Button
                  variant="accent"
                  disabled={verifyMutation.isPending}
                  onClick={() => handleVerifyPayment(unverifiedPayment)}
                >
                  {verifyMutation.isPending
                    ? "Retrying Verification..."
                    : "Retry Payment Verification"}
                </Button>
              ) : (
                <Button
                  variant="accent"
                  onClick={() => openRazorpayModal(pendingCheckout)}
                >
                  Open Razorpay Checkout
                </Button>
              )}
              <Link
                href={
                  isAuthenticated
                    ? `/account/orders/${encodeURIComponent(pendingCheckout.order.order_number)}`
                    : `/orders/track?order=${encodeURIComponent(pendingCheckout.order.order_number)}&email=${encodeURIComponent(guestEmail)}`
                }
                className={buttonVariants({
                  variant: "outline",
                  size: "md",
                })}
              >
                <span className="text-square-bg">View Order Status</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {!pendingCheckout && (!cart || cart.items.length === 0) ? (
        <div className="mt-10 rounded-[2px] border border-square-primary/12 bg-square-card p-10 text-center">
          <h2 className="font-display text-2xl font-bold">
            Your bag is empty
          </h2>
          <p className="mt-2 text-sm text-square-secondary">
            Add items to your shopping bag before proceeding to checkout.
          </p>
          <Link
            href="/shop"
            className={`${buttonVariants({ variant: "default" })} mt-5`}
          >
            Browse Drops
          </Link>
        </div>
      ) : !pendingCheckout ? (
        <form
          id="checkout-form"
          onSubmit={handleCheckout}
          className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-12 lg:gap-10"
        >
          {/* Mobile Collapsible Order Summary Accordion */}
          <div className="rounded-[2px] border border-square-primary/15 bg-square-card lg:hidden">
            <button
              type="button"
              aria-expanded={mobileSummaryOpen}
              onClick={() => setMobileSummaryOpen((o) => !o)}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-square-secondary">
                  Order Summary ({cart?.item_count ?? 0} item
                  {(cart?.item_count ?? 0) === 1 ? "" : "s"})
                </p>
                <p className="font-display text-base font-bold text-square-primary">
                  {mobileSummaryOpen
                    ? "Hide item breakdown & promo"
                    : "Review bag, shipping & promo code"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-bold tabular-nums">
                  {formatINR(estimatedTotal)}
                </span>
                {mobileSummaryOpen ? (
                  <ChevronUp className="h-4 w-4 text-square-secondary" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-square-secondary" />
                )}
              </div>
            </button>

            {mobileSummaryOpen ? (
              <div className="space-y-4 border-t border-square-primary/12 px-4 py-4">
                {renderOrderSummaryDetails("checkout-promo-mobile")}
              </div>
            ) : null}
          </div>

          <div className="space-y-6 lg:col-span-7 lg:space-y-8">
            {!isAuthenticated ? (
              <div className="space-y-4 rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold">
                    Contact Email
                  </h2>
                  <Link
                    href="/login?next=/checkout"
                    className="font-mono text-xs underline"
                  >
                    Already a member? Sign in
                  </Link>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="chk-email">
                    Email for Order Receipt &amp; Tracking
                  </Label>
                  <Input
                    id="chk-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="you@college.edu"
                  />
                </div>
              </div>
            ) : null}

            <div className="space-y-5 rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  <h2 className="font-display text-xl font-bold">
                    Shipping Address
                  </h2>
                </div>
                {isAuthenticated && addresses && addresses.length > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setUseNewAddress(!useNewAddress)}
                  >
                    {useNewAddress
                      ? "Use Saved Address"
                      : "Ship to Different Address"}
                  </Button>
                ) : null}
              </div>

              {isAuthenticated && loadingAddresses ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Skeleton className="h-24" />
                  <Skeleton className="h-24" />
                </div>
              ) : isAuthenticated && errorAddresses && !useNewAddress ? (
                <p className="text-xs text-red-700" role="alert">
                  Could not load saved addresses. Enter a shipping address below.
                </p>
              ) : null}

              {shouldUseSaved && addresses ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {addresses.map((addr) => {
                    const active = addr.id === effectiveAddressId;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedAddressId(addr.id)}
                        className={cn(
                          "min-h-[88px] rounded-[2px] border p-4 text-left transition-colors",
                          active
                            ? "border-square-primary bg-square-bg ring-2 ring-square-primary"
                            : "border-square-primary/15 bg-square-bg/60 hover:bg-square-bg"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <Badge variant={active ? "accent" : "outline"}>
                            {addr.label}
                          </Badge>
                        </div>
                        <p className="mt-2 font-display text-sm font-semibold">
                          {addr.recipient_name}
                        </p>
                        <p className="mt-0.5 text-xs text-square-secondary">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ""}, {addr.city},{" "}
                          {addr.state} — {addr.postal_code}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ship-name">Recipient Name</Label>
                    <Input
                      id="ship-name"
                      required
                      autoComplete="name"
                      value={addressForm.recipient_name}
                      onChange={(e) =>
                        setAddressForm({
                          ...addressForm,
                          recipient_name: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ship-phone">Phone</Label>
                    <Input
                      id="ship-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      value={addressForm.phone}
                      onChange={(e) =>
                        setAddressForm({
                          ...addressForm,
                          phone: e.target.value,
                        })
                      }
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="ship-line1">Address Line 1</Label>
                    <Input
                      id="ship-line1"
                      autoComplete="street-address"
                      required
                      value={addressForm.line1}
                      onChange={(e) =>
                        setAddressForm({
                          ...addressForm,
                          line1: e.target.value,
                        })
                      }
                      placeholder="Hostel / Street / Building"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="ship-line2">
                      Address Line 2 (Optional)
                    </Label>
                    <Input
                      id="ship-line2"
                      autoComplete="address-line2"
                      value={addressForm.line2}
                      onChange={(e) =>
                        setAddressForm({
                          ...addressForm,
                          line2: e.target.value,
                        })
                      }
                      placeholder="Wing, Room No, or Landmark"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ship-city">City</Label>
                    <Input
                      id="ship-city"
                      autoComplete="address-level2"
                      required
                      value={addressForm.city}
                      onChange={(e) =>
                        setAddressForm({
                          ...addressForm,
                          city: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ship-state">State</Label>
                    <Input
                      id="ship-state"
                      autoComplete="address-level1"
                      required
                      value={addressForm.state}
                      onChange={(e) =>
                        setAddressForm({
                          ...addressForm,
                          state: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="ship-pin">PIN Code</Label>
                    <Input
                      id="ship-pin"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="postal-code"
                      required
                      value={addressForm.postal_code}
                      onChange={(e) =>
                        setAddressForm({
                          ...addressForm,
                          postal_code: e.target.value,
                        })
                      }
                      placeholder="400076"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <aside className="hidden lg:col-span-5 lg:block">
            <div className="sticky top-24 space-y-5 rounded-[2px] border border-square-primary/15 bg-square-card p-6">
              <h2 className="font-display text-2xl font-bold">Order Summary</h2>

              {renderOrderSummaryDetails("checkout-promo")}

              <Button
                type="submit"
                variant="accent"
                size="lg"
                className="w-full"
                disabled={
                  checkoutMutation.isPending || verifyMutation.isPending
                }
              >
                <Lock className="h-4 w-4" />
                {checkoutMutation.isPending
                  ? "Creating Secure Order..."
                  : verifyMutation.isPending
                    ? "Verifying Payment..."
                    : `Pay ${formatINR(estimatedTotal)} with Razorpay`}
              </Button>

              <div className="flex items-center justify-center gap-2 text-xs text-square-secondary">
                <ShieldCheck className="h-4 w-4 text-square-primary" />
                <span>
                  256-bit HMAC signature verified · Zero duplicate charges
                </span>
              </div>
            </div>
          </aside>
        </form>
      ) : null}

      {/* Sticky Mobile Checkout Pay Bar */}
      {hasForm ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-square-primary/15 bg-square-bg/95 px-4 py-3 pb-safe backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-square-secondary">
                Total incl. GST
              </p>
              <p className="font-mono text-lg font-bold tabular-nums text-square-primary">
                {formatINR(estimatedTotal)}
              </p>
            </div>
            <Button
              type="submit"
              form="checkout-form"
              variant="accent"
              size="lg"
              disabled={checkoutMutation.isPending || verifyMutation.isPending}
              className="shrink-0"
            >
              <Lock className="h-4 w-4" />
              {checkoutMutation.isPending
                ? "Securing Order..."
                : verifyMutation.isPending
                  ? "Verifying..."
                  : "Pay with Razorpay"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="h-96" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
