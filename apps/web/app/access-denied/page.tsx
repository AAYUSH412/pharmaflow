"use client";

import { useRouter } from "next/navigation";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AccessDeniedPage() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-background)] px-6">
      <div className="flex flex-col items-center gap-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-warning-tint)]">
          <ShieldAlert size={28} className="text-[var(--color-warning-foreground)]" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-h1 font-semibold tracking-tight text-[var(--color-foreground)]">
            Access Denied
          </h1>
          <p className="mt-2 max-w-sm text-small text-[var(--color-foreground-muted)]">
            You do not have permission to view this page. Contact your administrator if you believe this is an error.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => router.push("/dashboard")}>
            Go to Dashboard
          </Button>
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft size={14} aria-hidden="true" className="mr-1.5" />
            Go Back
          </Button>
        </div>
      </div>
    </div>
  );
}
