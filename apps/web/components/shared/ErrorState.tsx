import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  title?: string;
  description?: string;
  retry?: () => void;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  description = "Could not load data. Please try again.",
  retry,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "flex min-h-[280px] flex-col items-center justify-center gap-4 rounded-lg border border-[var(--color-danger-tint)] bg-[var(--color-surface)] px-6 py-12 text-center",
        className,
      )}
      role="alert"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-danger-tint)]">
        <AlertCircle size={24} className="text-[var(--color-danger)]" aria-hidden="true" />
      </div>

      <div className="space-y-1.5">
        <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">{title}</h3>
        <p className="max-w-xs text-small text-[var(--color-foreground-muted)]">{description}</p>
      </div>

      <div className="flex items-center gap-2 mt-2">
        {retry && (
          <Button onClick={retry} variant="outline" size="default">
            Try again
          </Button>
        )}
        {action && (
          <Button onClick={action.onClick} variant="ghost" size="default">
            {action.label}
          </Button>
        )}
      </div>
    </div>
  );
}
