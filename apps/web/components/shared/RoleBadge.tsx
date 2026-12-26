import { cn } from "@/lib/utils";

const ROLE_CONFIG: Record<string, { label: string; classes: string }> = {
  ADMIN:      { label: "Admin",      classes: "bg-[var(--color-danger-tint)]  text-[var(--color-danger-foreground)]"  },
  SALES:      { label: "Sales",      classes: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]" },
  PRODUCTION: { label: "Production", classes: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]" },
  ACCOUNTS:   { label: "Accounts",   classes: "bg-[var(--color-info-tint)]    text-[var(--color-info-foreground)]"    },
  VIEWER:     { label: "Viewer",     classes: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]" },
};

interface RoleBadgeProps {
  role: string;
  className?: string;
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const config = ROLE_CONFIG[role];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap",
        config?.classes ?? "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
        className,
      )}
    >
      {config?.label ?? role}
    </span>
  );
}
