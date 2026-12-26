import { Inbox, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex min-h-[280px] flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-surface-muted)]">
        <Icon size={24} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
      </div>

      <div className="space-y-1.5">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">{title}</h3>
        <p className="max-w-xs text-small text-[var(--color-foreground-muted)]">{description}</p>
      </div>

      {action && (
        <Button onClick={action.onClick} size="default" className="mt-2">
          {action.label}
        </Button>
      )}
    </div>
  );
}
