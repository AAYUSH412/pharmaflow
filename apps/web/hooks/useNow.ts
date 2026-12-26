"use client";

import { useEffect, useState } from "react";

/**
 * Returns a timestamp that updates every minute.
 * Safe to use in render (no impure Date.now() calls during render).
 */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
