import { Skeleton } from "@/components/ui/skeleton";

export default function StorefrontLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <Skeleton className="h-14 w-72 rounded-[2px]" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="aspect-[4/5] rounded-[2px]" />
        <Skeleton className="aspect-[4/5] rounded-[2px]" />
        <Skeleton className="aspect-[4/5] rounded-[2px]" />
        <Skeleton className="aspect-[4/5] rounded-[2px]" />
      </div>
    </div>
  );
}
