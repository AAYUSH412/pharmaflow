"use client";

import { useEffect } from "react";

/**
 * Warns the user before leaving the page when the form has unsaved changes.
 * Covers: tab close, browser refresh, back/forward navigation.
 *
 * Usage inside a react-hook-form component:
 *   const { formState: { isDirty } } = useForm(...);
 *   useDirtyFormGuard(isDirty);
 */
export function useDirtyFormGuard(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;

    function handler(e: BeforeUnloadEvent) {
      e.preventDefault();
    }

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);
}
