/**
 * GST Calculator Utility
 *
 * Handles GST calculations for:
 * - Intra-state supplies: CGST + SGST (each half of total GST rate)
 * - Inter-state supplies: IGST (full GST rate)
 *
 * Based on Indian GST law
 */

export class GSTValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GSTValidationError';
  }
}

export interface GSTConfig {
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  splitGst: boolean;
}

export interface GSTCalculationResult {
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGstAmount: number;
  totalAmount: number;
  isIntraState: boolean;
  effectiveGstRate: number;
}

export interface ItemGSTCalculation {
  taxableValue: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGstAmount: number;
  totalAmount: number;
  isIntraState: boolean;
}

/**
 * Default GST rates for common categories
 * These can be overridden by company settings
 */
export const DEFAULT_GST_RATES: Record<string, number> = {
  '0': 0, // Nil rated
  '5': 5,
  '12': 12,
  '18': 18,
  '28': 28,
};

/**
 * Determine if a supply is intra-state or inter-state
 *
 * @param customerStateCode - Customer's state code (2-digit)
 * @param companyStateCode - Company's state code (2-digit)
 * @returns true if intra-state, false if inter-state
 */
export function isIntraStateSupply(
  customerStateCode: string | null | undefined,
  companyStateCode: string | null | undefined
): boolean {
  // If either state code is missing, default to inter-state (IGST).
  // IGST is the safer fallback — charging CGST+SGST on a true inter-state
  // sale is a hard GST non-compliance (GSTR-1 mismatch, notices, penalties).
  if (!customerStateCode || !companyStateCode) {
    return false;
  }

  return customerStateCode.trim() === companyStateCode.trim();
}

/**
 * Calculate GST for a single item
 *
 * @param taxableValue - The value before GST
 * @param gstRate - The GST rate (e.g., 18 for 18%)
 * @param isIntraState - Whether this is an intra-state supply
 * @returns GST calculation details for the item
 */
export function calculateItemGST(
  taxableValue: number,
  gstRate: number,
  isIntraState: boolean
): ItemGSTCalculation {
  const cgstAmount = isIntraState ? (taxableValue * gstRate) / 200 : 0;
  const sgstAmount = isIntraState ? (taxableValue * gstRate) / 200 : 0;
  const igstAmount = isIntraState ? 0 : (taxableValue * gstRate) / 100;
  const totalGstAmount = cgstAmount + sgstAmount + igstAmount;
  const totalAmount = taxableValue + totalGstAmount;

  return {
    taxableValue,
    gstRate,
    cgstAmount: roundToTwo(cgstAmount),
    sgstAmount: roundToTwo(sgstAmount),
    igstAmount: roundToTwo(igstAmount),
    totalGstAmount: roundToTwo(totalGstAmount),
    totalAmount: roundToTwo(totalAmount),
    isIntraState,
  };
}

/**
 * Calculate GST for an invoice (multiple items)
 *
 * @param items - Array of items with taxableValue and gstRate
 * @param isIntraState - Whether this is an intra-state supply
 * @param gstConfig - Company GST configuration
 * @returns Aggregated GST calculation for the invoice
 */
export function calculateInvoiceGST(
  items: Array<{ taxableValue: number; gstRate: number }>,
  isIntraState: boolean,
  gstConfig?: GSTConfig
): GSTCalculationResult {
  let subtotal = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  for (const item of items) {
    const result = calculateItemGST(item.taxableValue, item.gstRate, isIntraState);
    subtotal += result.taxableValue;
    totalCgst += result.cgstAmount;
    totalSgst += result.sgstAmount;
    totalIgst += result.igstAmount;
  }

  const totalGstAmount = totalCgst + totalSgst + totalIgst;
  const totalAmount = subtotal + totalGstAmount;

  // Calculate effective GST rate
  const effectiveGstRate = subtotal > 0 ? (totalGstAmount / subtotal) * 100 : 0;

  return {
    taxableValue: roundToTwo(subtotal),
    cgstAmount: roundToTwo(totalCgst),
    sgstAmount: roundToTwo(totalSgst),
    igstAmount: roundToTwo(totalIgst),
    totalGstAmount: roundToTwo(totalGstAmount),
    totalAmount: roundToTwo(totalAmount),
    isIntraState,
    effectiveGstRate: roundToTwo(effectiveGstRate),
  };
}

/**
 * Round to 2 decimal places
 */
function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Round to 4 decimal places (for intermediate calculations)
 */
function roundToFour(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Parse GST rate from string or number.
 * Throws GSTValidationError for invalid / missing input — never silently defaults.
 */
export function parseGstRate(value: unknown): number {
  if (typeof value === 'number') {
    if (isNaN(value)) {
      throw new GSTValidationError(`Invalid GST rate: NaN. Expected a valid number.`);
    }
    return value;
  }
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    if (isNaN(parsed)) {
      throw new GSTValidationError(`Invalid GST rate: "${value}". Expected a valid number.`);
    }
    return parsed;
  }
  throw new GSTValidationError(`Invalid GST rate: ${String(value)}. Expected a valid number.`);
}

/**
 * Get the applicable GST rate for an HSN code
 * This is a simplified version - in production, you'd have a full HSN database
 *
 * @param hsnCode - The HSN/SAC code
 * @returns The applicable GST rate
 */
export function getGstRateForHSN(hsnCode: string | null | undefined): number {
  if (!hsnCode) {
    return 18; // Default rate
  }

  // Extract the numeric part
  const numericPart = hsnCode.replace(/\D/g, '');

  // Common HSN rate mappings (simplified)
  const rateMappings: Record<string, number> = {
    '0': 0, // Nil rated
    '1': 1, // Some items at 0.25% or 1%
    '3': 3, // Gold, silver
    '5': 5, // Common items
    '12': 12,
    '18': 18,
    '28': 28,
  };

  // Check if the HSN code starts with a known rate
  for (const [rate, gstRate] of Object.entries(rateMappings)) {
    if (numericPart.startsWith(rate) && numericPart.length <= 4) {
      return gstRate;
    }
  }

  return 18; // Default rate
}

/**
 * Calculate reverse charge GST (for RCM supplies)
 * In reverse charge, the recipient pays the entire GST
 *
 * @param taxableValue - The value before GST
 * @param gstRate - The GST rate
 * @param isIntraState - Whether this is an intra-state supply
 * @returns GST calculation with reverse charge
 */
export function calculateReverseChargeGST(
  taxableValue: number,
  gstRate: number,
  isIntraState: boolean
): ItemGSTCalculation {
  const result = calculateItemGST(taxableValue, gstRate, isIntraState);

  // For reverse charge, the entire GST is paid by the recipient
  // The calculation is the same, but we mark it as RCM
  return result;
}

/**
 * Map Indian state name to 2-digit GST state code
 */
export function getStateCode(stateName: string): string {
  const stateCodes: Record<string, string> = {
    'Andhra Pradesh': '37',
    'Arunachal Pradesh': '12',
    'Assam': '18',
    'Bihar': '10',
    'Chhattisgarh': '22',
    'Goa': '30',
    'Gujarat': '24',
    'Haryana': '06',
    'Himachal Pradesh': '02',
    'Jharkhand': '20',
    'Karnataka': '29',
    'Kerala': '32',
    'Madhya Pradesh': '23',
    'Maharashtra': '27',
    'Manipur': '14',
    'Meghalaya': '17',
    'Mizoram': '15',
    'Nagaland': '13',
    'Odisha': '21',
    'Punjab': '03',
    'Rajasthan': '08',
    'Sikkim': '11',
    'Tamil Nadu': '33',
    'Telangana': '36',
    'Tripura': '16',
    'Uttar Pradesh': '09',
    'Uttarakhand': '05',
    'West Bengal': '19',
    'Delhi': '07',
    'Jammu and Kashmir': '01',
    'Ladakh': '38',
    'Puducherry': '34',
    'Chandigarh': '04',
    'Andaman and Nicobar': '35',
    'Dadra and Nagar Haveli': '26',
    'Daman and Diu': '25',
    'Lakshadweep': '31',
  };

  const code = stateCodes[stateName];
  if (!code) {
    throw new GSTValidationError(
      `Unknown state "${stateName}". Please provide the full state name (e.g. "Tamil Nadu") or update the customer/supplier record.`
    );
  }
  return code;
}
