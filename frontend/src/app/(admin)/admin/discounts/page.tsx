"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAdminDiscounts,
  useCreateDiscount,
  useToggleDiscount,
} from "@/hooks/useAdmin";
import { formatINR } from "@/lib/utils";

export default function AdminDiscountsPage() {
  const {
    data: discounts,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminDiscounts();
  const createMutation = useCreateDiscount();
  const toggleMutation = useToggleDiscount();

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<
    "percentage" | "fixed_paise"
  >("percentage");
  const [valueInput, setValueInput] = useState("15");
  const [minOrderInput, setMinOrderInput] = useState("999");
  const [maxDiscountInput, setMaxDiscountInput] = useState("");
  const [usageLimitInput, setUsageLimitInput] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const rawVal = Number(valueInput);
    const rawMin = Number(minOrderInput || "0");
    if (!Number.isFinite(rawVal) || rawVal < 1) return;
    if (discountType === "percentage" && rawVal > 100) return;

    const maxCapRs = maxDiscountInput ? Number(maxDiscountInput) : null;
    const usageLim = usageLimitInput ? Number(usageLimitInput) : null;

    createMutation.mutate(
      {
        code: code.trim().toUpperCase(),
        discount_type: discountType,
        value:
          discountType === "fixed_paise"
            ? Math.round(rawVal * 100)
            : Math.round(rawVal),
        min_order_paise: Math.max(0, Math.round(rawMin * 100)),
        max_discount_paise:
          maxCapRs && maxCapRs > 0 ? Math.round(maxCapRs * 100) : null,
        usage_limit: usageLim && usageLim > 0 ? Math.round(usageLim) : null,
      },
      {
        onSuccess: () => {
          setCode("");
          setMaxDiscountInput("");
          setUsageLimitInput("");
        },
      }
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
          Promotions
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
          Discount Campaigns
        </h1>
      </div>

      <form
        onSubmit={handleCreate}
        className="grid gap-4 rounded-[2px] border border-square-primary/12 bg-square-card p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4"
      >
        <div className="space-y-1.5">
          <Label htmlFor="disc-code">Code</Label>
          <Input
            id="disc-code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CAMPUS20"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="disc-type">Type</Label>
          <NativeSelect
            id="disc-type"
            value={discountType}
            onChange={(e) =>
              setDiscountType(e.target.value as "percentage" | "fixed_paise")
            }
          >
            <option value="percentage">Percentage (%)</option>
            <option value="fixed_paise">Flat INR (₹)</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="disc-val">
            Value ({discountType === "percentage" ? "%" : "₹"})
          </Label>
          <Input
            id="disc-val"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={discountType === "percentage" ? 100 : undefined}
            value={valueInput}
            onChange={(e) => setValueInput(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="disc-min">Min Order (₹)</Label>
          <Input
            id="disc-min"
            type="number"
            inputMode="numeric"
            min={0}
            value={minOrderInput}
            onChange={(e) => setMinOrderInput(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="disc-cap">Max Cap (₹)</Label>
          <Input
            id="disc-cap"
            type="number"
            inputMode="numeric"
            min={1}
            value={maxDiscountInput}
            onChange={(e) => setMaxDiscountInput(e.target.value)}
            placeholder="Optional cap"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="disc-limit">Usage Limit</Label>
          <Input
            id="disc-limit"
            type="number"
            inputMode="numeric"
            min={1}
            value={usageLimitInput}
            onChange={(e) => setUsageLimitInput(e.target.value)}
            placeholder="Unlimited"
          />
        </div>
        <div className="flex items-end sm:col-span-2">
          <Button
            type="submit"
            variant="accent"
            size="lg"
            className="w-full sm:w-auto"
            disabled={createMutation.isPending}
          >
            <Plus className="h-4 w-4" />
            {createMutation.isPending ? "Creating..." : "Create Campaign"}
          </Button>
        </div>
      </form>

      {isLoading ? (
        <Skeleton className="h-48" />
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center">
          <p className="font-display text-lg font-semibold">
            Could not load discount campaigns
          </p>
          <p className="mt-1 text-xs text-square-secondary">
            {error?.message}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      ) : !discounts || discounts.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-sm text-square-secondary">
          No discount campaigns created yet.
        </div>
      ) : (
        <div className="space-y-3">
          {discounts.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-5"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-bold">{d.code}</span>
                  <Badge variant={d.is_active ? "accent" : "outline"}>
                    {d.is_active ? "Active" : "Paused"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-square-secondary tabular-nums">
                  {d.discount_type === "percentage"
                    ? `${d.value}% off`
                    : `${formatINR(d.value)} off`}{" "}
                  · Min order {formatINR(d.min_order_paise)}
                  {d.max_discount_paise
                    ? ` · Cap ${formatINR(d.max_discount_paise)}`
                    : ""}{" "}
                  · Used {d.used_count}
                  {d.usage_limit ? `/${d.usage_limit}` : ""} times
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={toggleMutation.isPending}
                onClick={() =>
                  toggleMutation.mutate({
                    discountId: d.id,
                    is_active: !d.is_active,
                  })
                }
              >
                {d.is_active ? "Pause" : "Activate"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
