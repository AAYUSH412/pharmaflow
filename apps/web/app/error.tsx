"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log to browser console for local debugging
    console.error(error);

    // Report to backend so errors are not invisible in production
    fetch("/api/log-client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: error.message,
        stack: error.stack,
        digest: error.digest,
        url: typeof window !== "undefined" ? window.location.href : undefined,
      }),
    }).catch(() => {}); // Silently fail if backend is unreachable
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--color-background)] text-center px-4">
      <AlertTriangle size={48} className="text-[var(--color-danger)]" aria-hidden="true" />
      <div>
        <h1 className="text-h1 font-semibold text-[var(--color-foreground)]">Something went wrong</h1>
        <p className="mt-2 text-small text-[var(--color-foreground-muted)]">
          An unexpected error occurred. Please try again.
        </p>
        {error.digest && (
          <p className="mt-1 font-mono text-caption text-[var(--color-foreground-subtle)]">
            Error ID: {error.digest}
          </p>
        )}
      </div>
      <Button onClick={reset} size="sm">
        Try again
      </Button>
    </div>
  );
}
