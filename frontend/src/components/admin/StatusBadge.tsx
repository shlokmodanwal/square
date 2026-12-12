import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  approved: "bg-square-accent text-square-primary",
  confirmed: "bg-square-accent text-square-primary",
  delivered: "bg-square-primary text-square-bg",
  completed: "bg-square-primary text-square-bg",
  pending_review: "bg-amber-200 text-amber-950",
  pending_payment: "bg-amber-100 text-amber-900",
  printing: "bg-blue-100 text-blue-950",
  in_production: "bg-blue-100 text-blue-950",
  changes_requested: "bg-orange-100 text-orange-950",
  rejected: "bg-red-100 text-red-900",
  cancelled: "bg-red-100 text-red-900",
};

export function StatusBadge({ status }: { status: string }) {
  const style =
    STATUS_STYLES[status] ?? "bg-square-card text-square-secondary";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[2px] border border-square-primary/10 px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider",
        style
      )}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
