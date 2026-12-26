"use client";

import { type ReactNode } from "react";
import { Monitor } from "lucide-react";
import { useIsMobile } from "@/hooks/useMediaQuery";

interface MobileBlockerProps {
  children: ReactNode;
}

export function MobileBlocker({ children }: MobileBlockerProps) {
  const isMobile = useIsMobile();

  if (!isMobile) return <>{children}</>;

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-8 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-surface-muted)]">
        <Monitor size={28} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
      </div>
      <div className="space-y-2 max-w-xs">
        <h2 className="text-h2 font-semibold text-[var(--color-foreground)]">
          Best viewed on desktop
        </h2>
        <p className="text-small text-[var(--color-foreground-muted)]">
          This page is optimised for tablet and desktop screens. Please switch to a larger device.
        </p>
      </div>
    </div>
  );
}
