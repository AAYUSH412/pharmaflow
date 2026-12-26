import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center px-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-surface-muted)]">
        <FileQuestion size={28} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
      </div>

      <div className="space-y-1.5 max-w-sm">
        <h1 className="text-h1 font-semibold text-[var(--color-foreground)]">Page not found</h1>
        <p className="text-small text-[var(--color-foreground-muted)]">
          This page does not exist or has not been built yet.
        </p>
      </div>

      <Button asChild variant="outline" size="sm">
        <Link href="/">
          <ArrowLeft size={14} aria-hidden="true" />
          Back to dashboard
        </Link>
      </Button>
    </div>
  );
}
