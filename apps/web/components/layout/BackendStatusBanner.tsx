"use client";

import { useEffect, useRef, useState } from "react";
import { ServerCrash } from "lucide-react";
import { env } from "@/lib/env";

const POLL_INTERVAL_MS = 30_000;
const HEALTH_URL = `${env.NEXT_PUBLIC_API_URL}/health`;

type HealthStatus = "unknown" | "ok" | "error";

export function BackendStatusBanner() {
  const [status, setStatus] = useState<HealthStatus>("unknown");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    const poll = async () => {
      try {
        const res = await fetch(HEALTH_URL, {
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });
        if (mountedRef.current) setStatus(res.ok ? "ok" : "error");
      } catch {
        if (mountedRef.current) setStatus("error");
      }
    };

    const id = setInterval(poll, POLL_INTERVAL_MS);
    poll();

    return () => {
      mountedRef.current = false;
      clearInterval(id);
    };
  }, []);

  if (status !== "error") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-600 px-4 py-2 text-white text-small"
    >
      <ServerCrash size={14} aria-hidden="true" />
      <span>Backend is unreachable. Data may be stale — please try again shortly.</span>
    </div>
  );
}
