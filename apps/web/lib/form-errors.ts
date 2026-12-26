"use client";

import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { extractApiDetails } from "./toast";

/**
 * Maps backend validation `details` (from Zod middleware) onto a React Hook Form.
 * Call this in the catch block of a mutateAsync call inside a form submit handler.
 *
 * Backend sends: { field: "body.fieldName", message: "..." }
 * This strips the "body." prefix and calls setError("fieldName", { message }).
 *
 * Returns true if any field errors were set (so callers can skip re-throwing).
 */
export function applyApiErrors<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
): boolean {
  const details = extractApiDetails(err);
  if (!details.length) return false;

  details.forEach(({ field, message }) => {
    const fieldName = field.replace(/^body\./, "") as Path<T>;
    setError(fieldName, { type: "server", message });
  });

  return true;
}
