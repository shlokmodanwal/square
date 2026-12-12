"use client";

import { Ruler } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface SizeGuideSheetProps {
  open: boolean;
  onClose: () => void;
  fitLabel?: string;
}

const SIZE_CHART_IN = [
  { size: "XS", chest: "40.0", length: "26.5", shoulder: "19.5", sleeve: "8.2" },
  { size: "S", chest: "42.0", length: "27.5", shoulder: "20.5", sleeve: "8.6" },
  { size: "M", chest: "44.0", length: "28.5", shoulder: "21.5", sleeve: "9.0" },
  { size: "L", chest: "46.5", length: "29.5", shoulder: "22.5", sleeve: "9.4" },
  { size: "XL", chest: "49.0", length: "30.5", shoulder: "23.5", sleeve: "9.8" },
  { size: "XXL", chest: "51.5", length: "31.5", shoulder: "24.5", sleeve: "10.2" },
];

function toCm(inches: string): string {
  return (Number(inches) * 2.54).toFixed(1);
}

export function SizeGuideSheet({
  open,
  onClose,
  fitLabel = "Oversized Boxy Cut",
}: SizeGuideSheetProps) {
  const [unit, setUnit] = useState<"IN" | "CM">("IN");

  return (
    <Sheet open={open} onClose={onClose} side="right" title="Fit & Size Guide">
      <div className="space-y-6 p-6">
        <div className="flex items-start justify-between gap-3 border border-square-primary/14 bg-square-card p-4">
          <div>
            <Badge variant="accent">{fitLabel}</Badge>
            <p className="mt-2 text-xs leading-relaxed text-square-secondary">
              Engineered with a dropped shoulder and structured thick rib
              collar. Take your usual size for a boxy silhouette, or size down
              for a cleaner regular drape.
            </p>
          </div>
          <Ruler className="h-5 w-5 shrink-0 text-square-primary" />
        </div>

        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-square-secondary">
            Garment Measurements
          </span>
          <div className="inline-flex border border-square-primary/20 bg-square-bg">
            {(["IN", "CM"] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => setUnit(u)}
                className={cn(
                  "h-8 px-3 font-mono text-[11px] font-semibold transition-colors",
                  unit === u
                    ? "bg-square-primary text-square-bg"
                    : "text-square-secondary hover:text-square-primary"
                )}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-square-primary/14 bg-square-bg">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead className="border-b border-square-primary/14 bg-square-card/70 text-[10px] uppercase tracking-wider text-square-secondary">
              <tr>
                <th className="px-3 py-2.5">Size</th>
                <th className="px-3 py-2.5 text-right">Chest</th>
                <th className="px-3 py-2.5 text-right">Length</th>
                <th className="px-3 py-2.5 text-right">Shoulder</th>
                <th className="px-3 py-2.5 text-right">Sleeve</th>
              </tr>
            </thead>
            <tbody>
              {SIZE_CHART_IN.map((row) => (
                <tr
                  key={row.size}
                  className="border-b border-square-primary/10 last:border-0"
                >
                  <td className="px-3 py-2.5 font-bold">{row.size}</td>
                  <td className="px-3 py-2.5 text-right">
                    {unit === "IN" ? `${row.chest}"` : toCm(row.chest)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {unit === "IN" ? `${row.length}"` : toCm(row.length)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {unit === "IN" ? `${row.shoulder}"` : toCm(row.shoulder)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {unit === "IN" ? `${row.sleeve}"` : toCm(row.sleeve)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-2 border-t border-square-primary/12 pt-4 text-xs text-square-secondary">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-square-primary">
            How to Measure
          </p>
          <p>
            <strong>Chest:</strong> Measured around the garment 1 inch below
            the armhole. Tolerance ±0.5 inch on pre-shrunk combed cotton.
          </p>
          <p>
            <strong>Model Reference:</strong> 6&apos;0&quot; (183 cm) wearing
            size <strong>L</strong> for an authentic collegiate boxy fit.
          </p>
        </div>
      </div>
    </Sheet>
  );
}
