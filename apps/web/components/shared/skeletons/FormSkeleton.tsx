import { cn } from "@/lib/utils";

interface FormSkeletonProps {
  fields?: number;
  className?: string;
}

export function FormSkeleton({ fields = 6, className }: FormSkeletonProps) {
  return (
    <div className={cn("space-y-6", className)} aria-busy="true" aria-label="Loading">
      {/* Page header */}
      <div className="space-y-2">
        <div className="h-4 w-32 animate-pulse rounded bg-[var(--color-border)]" />
        <div className="h-7 w-48 animate-pulse rounded bg-[var(--color-border)]" />
        <div className="h-4 w-72 animate-pulse rounded bg-[var(--color-border)]" />
      </div>

      {/* Form card */}
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5">
        <div className="h-5 w-28 animate-pulse rounded bg-[var(--color-border)]" />
        <div className="grid grid-cols-2 gap-x-6 gap-y-5">
          {Array.from({ length: fields }).map((_, i) => (
            <div key={i} className={cn("space-y-1.5", i === fields - 1 && fields % 2 !== 0 ? "col-span-2" : "")}>
              <div className="h-3 w-20 animate-pulse rounded bg-[var(--color-border)]" />
              <div className="h-9 w-full animate-pulse rounded-md bg-[var(--color-border)]" />
            </div>
          ))}
        </div>
      </div>

      {/* Action bar */}
      <div className="flex justify-end gap-3">
        <div className="h-9 w-20 animate-pulse rounded-md bg-[var(--color-border)]" />
        <div className="h-9 w-28 animate-pulse rounded-md bg-[var(--color-border)]" />
      </div>
    </div>
  );
}
