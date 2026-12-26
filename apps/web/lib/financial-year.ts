/**
 * Returns the current financial year in the format "YY-YY" (e.g. "25-26").
 * FY starts April 1 and ends March 31.
 */
export function currentFY(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed; March = 2, April = 3
  const fyStartYear = month >= 3 ? year : year - 1;
  return `${String(fyStartYear).slice(-2)}-${String(fyStartYear + 1).slice(-2)}`;
}

/**
 * Returns the display label for a FY string, e.g. "25-26" → "FY 2025-26".
 */
export function fyLabel(fy: string): string {
  const parts = fy.split("-");
  if (parts.length !== 2) return `FY ${fy}`;
  return `FY 20${parts[0]}-${parts[1]}`;
}

/**
 * Generates a list of financial years from `count` years ago up to the current FY.
 */
export function fyOptions(count = 4): string[] {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const currentStart = month >= 3 ? year : year - 1;
  return Array.from({ length: count }, (_, i) => {
    const startYear = currentStart - (count - 1 - i);
    return `${String(startYear).slice(-2)}-${String(startYear + 1).slice(-2)}`;
  });
}

/**
 * Returns the 12 months of a financial year in order (Apr → Mar).
 */
export const FY_MONTH_NAMES = [
  "Apr", "May", "Jun", "Jul", "Aug", "Sep",
  "Oct", "Nov", "Dec", "Jan", "Feb", "Mar",
];

/** Maps 1-based month number to its FY month number (1=Apr ... 12=Mar) */
export const MONTHS = [
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
];
