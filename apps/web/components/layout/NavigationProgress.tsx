"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname } from "next/navigation";

export function NavigationProgress() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const pathname = usePathname();
  const lastPathname = useRef(pathname);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const start = useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    if (doneRef.current) clearTimeout(doneRef.current);
    setVisible(true);
    setProgress(20);
    let p = 20;
    tickRef.current = setInterval(() => {
      p = Math.min(p + (90 - p) * 0.15, 90);
      setProgress(p);
    }, 200);
  }, []);

  const done = useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    setProgress(100);
    doneRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 250);
  }, []);

  useEffect(() => {
    if (pathname !== lastPathname.current) {
      lastPathname.current = pathname;
      done();
    }
  }, [pathname, done]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      const anchor = (e.target as Element).closest("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      if (
        href.startsWith("http") ||
        href.startsWith("//") ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        (anchor as HTMLAnchorElement).target === "_blank"
      ) return;
      start();
    }
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      if (tickRef.current) clearInterval(tickRef.current);
      if (doneRef.current) clearTimeout(doneRef.current);
    };
  }, [start]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-[2px] bg-[var(--color-primary)]"
      style={{
        width: `${progress}%`,
        transition: progress === 100 ? "width 150ms ease-out" : "width 200ms linear",
      }}
    />
  );
}
