import { cn } from "@/lib/utils";

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
}

const COL_WIDTHS = ["w-[30%]", "w-[20%]", "w-[20%]", "w-[15%]", "w-[10%]", "w-[5%]"];

export function TableSkeleton({ rows = 8, columns = 5, className }: TableSkeletonProps) {
  return (
    <div
      className={cn("overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]", className)}
      aria-busy="true"
      aria-label="Loading table"
    >
      {/* Toolbar skeleton */}
      <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
        <div className="h-7 w-56 animate-pulse rounded-md bg-[var(--color-surface-muted)]" />
        <div className="h-7 w-24 animate-pulse rounded-md bg-[var(--color-surface-muted)]" />
      </div>

      {/* Header row */}
      <div className="flex items-center gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-2">
        {Array.from({ length: Math.min(columns, COL_WIDTHS.length) }).map((_, i) => (
          <div
            key={i}
            className={cn("h-3 animate-pulse rounded bg-[var(--color-border-strong)]", COL_WIDTHS[i])} // header row keeps stronger tint
          />
        ))}
      </div>

      {/* Body rows */}
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          className="flex items-center gap-4 border-b border-[var(--color-border)] px-4 py-3 last:border-0"
        >
          {Array.from({ length: Math.min(columns, COL_WIDTHS.length) }).map((_, colIdx) => (
            <div
              key={colIdx}
              className={cn(
                "h-3.5 animate-pulse rounded bg-[var(--color-surface-muted)]",
                COL_WIDTHS[colIdx],
                // Vary width slightly for realism
                rowIdx % 3 === 0 && colIdx === 0 && "w-[25%]",
              )}
            />
          ))}
        </div>
      ))}

      {/* Pagination skeleton */}
      <div className="flex items-center justify-between border-t border-[var(--color-border)] px-4 py-3">
        <div className="h-4 w-32 animate-pulse rounded bg-[var(--color-surface-muted)]" />
        <div className="flex gap-1.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-7 w-7 animate-pulse rounded bg-[var(--color-surface-muted)]" />
          ))}
        </div>
      </div>
    </div>
  );
}
