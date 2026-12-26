import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--color-background)] text-center px-4">
      <FileQuestion size={48} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
      <div>
        <h1 className="text-h1 font-semibold text-[var(--color-foreground)]">Page not found</h1>
        <p className="mt-2 text-small text-[var(--color-foreground-muted)]">
          The page you are looking for does not exist or has been moved.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-1.5 text-small font-medium text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Go to dashboard
      </Link>
    </div>
  );
}
