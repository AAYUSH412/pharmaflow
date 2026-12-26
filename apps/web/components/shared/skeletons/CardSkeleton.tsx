import { cn } from "@/lib/utils";

interface CardSkeletonProps {
  className?: string;
}

export function CardSkeleton({ className }: CardSkeletonProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5",
        className,
      )}
      aria-busy="true"
      aria-label="Loading"
    >
      {/* Icon placeholder */}
      <div className="mb-4 flex items-center justify-between">
        <div className="h-4 w-28 animate-pulse rounded bg-[var(--color-surface-muted)]" />
        <div className="h-8 w-8 animate-pulse rounded-lg bg-[var(--color-surface-muted)]" />
      </div>
      {/* Value */}
      <div className="mb-2 h-8 w-36 animate-pulse rounded bg-[var(--color-surface-muted)]" />
      {/* Delta */}
      <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--color-surface-muted)]" />
    </div>
  );
}
