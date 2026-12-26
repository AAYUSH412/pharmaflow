import { FlaskConical } from "lucide-react";
import { isDemoMode } from "@/lib/env";

/** Shown on every dashboard page when NEXT_PUBLIC_DEMO_MODE=true. */
export function DemoBanner() {
  if (!isDemoMode) return null;
  return (
    <div
      role="note"
      className="flex items-center justify-center gap-2 bg-[var(--color-primary)] px-4 py-1.5 text-center text-caption text-white"
    >
      <FlaskConical size={13} aria-hidden="true" />
      <span>
        Public demo with fictional data: it resets every night, and account, settings and upload changes are
        disabled.{" "}
        <a
          href="https://github.com/AAYUSH412/pharmaflow"
          target="_blank"
          rel="noreferrer"
          className="font-medium underline underline-offset-2"
        >
          Self-host PharmaFlow
        </a>
      </span>
    </div>
  );
}
