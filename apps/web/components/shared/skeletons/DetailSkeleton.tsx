import { cn } from "@/lib/utils";

interface DetailSkeletonProps {
  sections?: number;
  className?: string;
}

export function DetailSkeleton({ sections = 2, className }: DetailSkeletonProps) {
  return (
    <div className={cn("space-y-6", className)} aria-busy="true" aria-label="Loading">
      {/* Page header skeleton */}
      <div className="space-y-2">
        <div className="h-4 w-32 animate-pulse rounded bg-[var(--color-border)]" />
        <div className="flex items-center justify-between">
          <div className="h-7 w-56 animate-pulse rounded bg-[var(--color-border)]" />
          <div className="flex gap-2">
            <div className="h-8 w-20 animate-pulse rounded-md bg-[var(--color-border)]" />
            <div className="h-8 w-20 animate-pulse rounded-md bg-[var(--color-border)]" />
          </div>
        </div>
      </div>

      {/* Status timeline skeleton */}
      <div className="flex items-center gap-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="h-6 w-20 animate-pulse rounded-full bg-[var(--color-border)]" />
            {i < 4 && <div className="h-px w-6 bg-[var(--color-border)]" />}
          </div>
        ))}
      </div>

      {/* Tab bar skeleton */}
      <div className="flex gap-1 border-b border-[var(--color-border)]">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={cn(
              "h-9 animate-pulse rounded-t-md bg-[var(--color-border)] px-4",
              i === 1 ? "w-24" : i === 2 ? "w-28" : "w-20",
            )}
          />
        ))}
      </div>

      {/* Content sections */}
      {Array.from({ length: sections }).map((_, sIdx) => (
        <div
          key={sIdx}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4"
        >
          <div className="h-5 w-32 animate-pulse rounded bg-[var(--color-border)]" />
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            {Array.from({ length: 6 }).map((_, fIdx) => (
              <div key={fIdx} className="space-y-1.5">
                <div className="h-3 w-20 animate-pulse rounded bg-[var(--color-border)]" />
                <div className={cn(
                  "h-4 animate-pulse rounded bg-[var(--color-border)]",
                  fIdx % 3 === 0 ? "w-[80%]" : fIdx % 3 === 1 ? "w-[60%]" : "w-[70%]",
                )} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
