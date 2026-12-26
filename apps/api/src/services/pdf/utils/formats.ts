// ============================================================================
// CURRENCY FORMATTING
// ============================================================================

/**
 * Format a number as Indian Rupees with 2 decimal places
 * Example: 1234567.89 → "12,34,567.89"
 */
export const inr = (value: number): string =>
  value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// ============================================================================
// DATE FORMATTING
// ============================================================================

/**
 * Format a date as DD/MM/YYYY
 * Example: 2026-04-28 → "28/04/2026"
 */
export const formatDate = (value: Date | string): string => {
  const d = value instanceof Date ? value : new Date(value);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

// ============================================================================
// NUMBER TO WORDS (INDIAN NUMBERING SYSTEM)
// ============================================================================
export { numberToWords, amountToCurrencyWords, amountToWordsOnly } from '../../../utils/number-to-words';
