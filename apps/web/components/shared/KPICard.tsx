import { type ElementType } from "react";
import Link from "next/link";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

interface KPICardProps {
  title: string;
  value: string;
  delta?: {
    value: number;
    label?: string;
  };
  icon: ElementType;
  iconClassName?: string;
  href?: string;
  isLoading?: boolean;
  className?: string;
}

function KPIContent({
  title,
  value,
  delta,
  icon: Icon,
  iconClassName,
  isLoading,
}: Omit<KPICardProps, "href" | "className">) {
  const deltaPositive = delta && delta.value > 0;
  const deltaNegative = delta && delta.value < 0;

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <p className="text-small font-medium text-[var(--color-foreground-muted)]">{title}</p>
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-tint)]",
            iconClassName,
          )}
        >
          <Icon size={18} className="text-[var(--color-primary)]" aria-hidden="true" />
        </div>
      </div>

      {/* Value */}
      {isLoading ? (
        <div className="space-y-2 mt-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
      ) : (
        <div className="mt-2">
          <p className="font-mono tabular-nums text-display font-semibold tracking-tight text-[var(--color-foreground)]">
            {value}
          </p>

          {delta && delta.value !== 0 && (
            <div
              className={cn(
                "mt-1.5 flex items-center gap-1 text-small",
                deltaPositive && "text-[var(--color-success-foreground)]",
                deltaNegative && "text-[var(--color-danger-foreground)]",
                !deltaPositive && !deltaNegative && "text-[var(--color-foreground-muted)]",
              )}
            >
              {deltaPositive ? (
                <TrendingUp size={13} aria-hidden="true" />
              ) : (
                <TrendingDown size={13} aria-hidden="true" />
              )}
              <span>
                {deltaPositive ? "+" : ""}
                {delta.value.toFixed(1)}%
                {delta.label ? ` ${delta.label}` : " vs last month"}
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function KPICard({
  title,
  value,
  delta,
  icon,
  iconClassName,
  href,
  isLoading,
  className,
}: KPICardProps) {
  const base = cn(
    "rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-shadow duration-150",
    href && "hover:shadow-[var(--shadow-sm)] cursor-pointer",
    className,
  );

  const content = (
    <KPIContent
      title={title}
      value={value}
      delta={delta}
      icon={icon}
      iconClassName={iconClassName}
      isLoading={isLoading}
    />
  );

  if (href) {
    return (
      <Link href={href} className={base} aria-label={`View ${title}`}>
        {content}
      </Link>
    );
  }

  return <div className={base}>{content}</div>;
}
