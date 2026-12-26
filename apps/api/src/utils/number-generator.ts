/**
 * Number Generator Utilities
 *
 * Handles generation of sequential numbers for:
 * - Purchase Orders:  PO/YY-YY/NNNNN  (e.g., PO/25-26/00123)
 * - Invoices:         INV/YY-YY/NNNNN (e.g., INV/25-26/00123)
 * - Quotations:       QT/YY-YY/NNNNN  (e.g., QT/25-26/00123)
 * - Batch Records:    B/YY-YY/NNNNN   (e.g., B/25-26/00123)
 * - Raw Materials:    RM/YY-YY/NNNN   (e.g., RM/25-26/0001)
 * - Formulations:     FM/YY-YY/NNNN   (e.g., FM/25-26/0001)
 * - Inquiries:        INQ/YY-YY/NNNNN (e.g., INQ/25-26/00123)
 * - Payments:         PAY/YY-YY/NNNNN (e.g., PAY/25-26/00123)
 *
 * Simple (no financial year):
 * - Equipment:        EQP-NNNN        (e.g., EQP-0003)
 * - Products:         PROD-NNNN       (e.g., PROD-0005)
 */

import { prisma, Prisma } from '@repo/database';

const IST_OFFSET_MS = 5 * 60 * 60 * 1000 + 30 * 60 * 1000; // IST = UTC+5:30

function getISTParts(date: Date): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parseInt(parts.find((p) => p.type === 'year')!.value, 10);
  const month = parseInt(parts.find((p) => p.type === 'month')!.value, 10) - 1; // 0-indexed
  return { year, month };
}

function createISTDate(year: number, month: number, day: number, hours = 0, minutes = 0, seconds = 0, ms = 0): Date {
  return new Date(Date.UTC(year, month, day, hours, minutes, seconds, ms) - IST_OFFSET_MS);
}

export type DocType = 'PO' | 'INV' | 'QT' | 'B' | 'RM' | 'INQ' | 'PAY' | 'FM';

export type SimpleDocType = 'EQP' | 'PROD';

export interface SimpleNumberFormatConfig {
  prefix: SimpleDocType;
  sequenceLength: number;
}

export interface NumberFormatConfig {
  prefix: DocType;
  separator: string;
  sequenceLength: number;
}

/**
 * Get the financial year from a date
 * Financial year in India: April 1 to March 31
 * Example: April 2026 → "26-27", March 2026 → "25-26"
 */
export function getFinancialYear(date: Date = new Date()): string {
  const { year, month } = getISTParts(date);

  // If month is April (3) or later, FY = current year to next year
  // If month is Jan-Mar (0-2), FY = previous year to current year
  if (month >= 3) {
    // April onwards: FY = current year to next year
    // e.g., April 2026 → "26-27"
    const startYear = (year - 2000).toString().padStart(2, '0');
    const endYear = ((year + 1 - 2000).toString()).padStart(2, '0');
    return `${startYear}-${endYear}`;
  } else {
    // Jan-Mar: FY = previous year to current year
    // e.g., March 2026 → "25-26"
    const startYear = ((year - 1 - 2000).toString()).padStart(2, '0');
    const endYear = (year - 2000).toString().padStart(2, '0');
    return `${startYear}-${endYear}`;
  }
}

/**
 * Get the start/end Date objects for a financial year string
 * e.g., "25-26" → { start: 2025-04-01, end: 2026-03-31 }
 */
export function getFyDateRange(fy?: string): { start: Date; end: Date; fy: string } {
  const financialYear = fy || getFinancialYear();
  const parts = financialYear.split('-');
  const startYr = parseInt(parts[0] || '0', 10) + 2000;
  const endYr = parseInt(parts[1] || '0', 10) + 2000;
  return {
    fy: financialYear,
    start: createISTDate(startYr, 3, 1), // April 1 00:00:00 IST
    end: createISTDate(endYr, 2, 31, 23, 59, 59, 999), // March 31 23:59:59.999 IST
  };
}

/**
 * Parse financial year to get the start year
 * e.g., "25-26" → 2025
 */
export function parseFinancialYear(fy: string): number {
  const [startYear = '0'] = fy.split('-');
  return parseInt(startYear, 10) + 2000;
}

/**
 * Get the format configuration for each document type
 */
export function getFormatConfig(docType: DocType): NumberFormatConfig {
  switch (docType) {
    case 'PO':
      return { prefix: 'PO', separator: '/', sequenceLength: 5 };
    case 'INV':
      return { prefix: 'INV', separator: '/', sequenceLength: 5 };
    case 'QT':
      return { prefix: 'QT', separator: '/', sequenceLength: 5 };
    case 'B':
      return { prefix: 'B', separator: '/', sequenceLength: 5 };
    case 'RM':
      return { prefix: 'RM', separator: '/', sequenceLength: 4 };
    case 'FM':
      return { prefix: 'FM', separator: '/', sequenceLength: 4 };
    case 'INQ':
      return { prefix: 'INQ', separator: '/', sequenceLength: 5 };
    case 'PAY':
      return { prefix: 'PAY', separator: '/', sequenceLength: 5 };
    default:
      throw new Error(`Unknown document type: ${docType}`);
  }
}

/**
 * Scan existing records to find the current max sequence for a docType + FY.
 * Used only once per (docType, financialYear) pair to seed the DocumentCounter
 * on first deployment — prevents collisions with pre-existing document numbers.
 */
async function getMaxExistingSequence(
  tx: Prisma.TransactionClient,
  docType: DocType,
  config: NumberFormatConfig,
  financialYear: string
): Promise<number> {
  const startsWith = `${config.prefix}/${financialYear}/`;
  let lastRecord: any = null;

  switch (docType) {
    case 'PO':
      lastRecord = await tx.purchaseOrder.findFirst({
        where: { poNumber: { startsWith } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      break;
    case 'INV':
      lastRecord = await tx.invoice.findFirst({
        where: { invoiceNumber: { startsWith } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      break;
    case 'QT':
      lastRecord = await tx.quotation.findFirst({
        where: { quotationNumber: { startsWith } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      break;
    case 'B':
      lastRecord = await tx.batchRecord.findFirst({
        where: { batchNumber: { startsWith } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      break;
    case 'RM':
      lastRecord = await tx.rawMaterial.findFirst({
        where: { code: { startsWith } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      break;
    case 'FM':
      lastRecord = await tx.formulation.findFirst({
        where: { code: { startsWith } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      break;
    case 'INQ':
      lastRecord = await tx.inquiry.findFirst({
        where: { inquiryNumber: { startsWith } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      break;
    case 'PAY':
      lastRecord = await tx.payment.findFirst({
        where: { paymentNumber: { startsWith } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      break;
  }

  if (!lastRecord) return 0;

  const numberString =
    lastRecord.poNumber ??
    lastRecord.invoiceNumber ??
    lastRecord.quotationNumber ??
    lastRecord.batchNumber ??
    lastRecord.code ??
    lastRecord.inquiryNumber ??
    lastRecord.paymentNumber;

  const parts = (numberString as string | undefined)?.split('/');
  if (parts && parts.length === 3) {
    const seq = parseInt(parts[2] ?? '0', 10);
    if (!isNaN(seq)) return seq;
  }
  return 0;
}

/**
 * Generate the next number for a document type.
 * Format: PREFIX/YY-YY/NNNNN
 *
 * Uses an atomic DocumentCounter row (upsert + increment inside a Serializable
 * transaction) — eliminates the read-then-write race condition that could
 * produce duplicate document numbers under concurrent requests.
 *
 * On first use per (docType, financialYear), seeds the counter from the
 * highest existing sequence so pre-migration documents are never re-used.
 */
export async function getNextNumber(
  docType: DocType,
  referenceDate: Date = new Date()
): Promise<string> {
  const config = getFormatConfig(docType);
  const financialYear = getFinancialYear(referenceDate);

  const counter = await prisma.$transaction(async (tx) => {
    const existing = await tx.documentCounter.findUnique({
      where: { docType_financialYear: { docType: config.prefix, financialYear } },
    });

    if (existing) {
      return tx.documentCounter.update({
        where: { docType_financialYear: { docType: config.prefix, financialYear } },
        data: { lastSequence: { increment: 1 } },
      });
    }

    // Counter does not exist yet — seed from the max existing sequence
    // to guarantee no collision with documents created before this migration.
    const maxSeq = await getMaxExistingSequence(tx, docType, config, financialYear);

    return tx.documentCounter.create({
      data: { docType: config.prefix, financialYear, lastSequence: maxSeq + 1 },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  const sequencePadded = counter.lastSequence.toString().padStart(config.sequenceLength, '0');
  return `${config.prefix}/${financialYear}/${sequencePadded}`;
}

/**
 * Peek at what the next number would be WITHOUT consuming it.
 * Used by preview endpoints so opening a "New" page doesn't waste sequences.
 */
export async function peekNextNumber(
  docType: DocType,
  referenceDate: Date = new Date()
): Promise<string> {
  const config = getFormatConfig(docType);
  const financialYear = getFinancialYear(referenceDate);

  const counter = await prisma.documentCounter.findUnique({
    where: { docType_financialYear: { docType: config.prefix, financialYear } },
  });

  let nextSeq = 1;
  if (counter) {
    nextSeq = counter.lastSequence + 1;
  } else {
    // No counter yet — check existing records to avoid collision
    const maxSeq = await getMaxExistingSequence(prisma, docType, config, financialYear);
    nextSeq = maxSeq + 1;
  }

  return getNumberPreview(docType, nextSeq, financialYear);
}

/**
 * Get the format configuration for simple (non-FY) document types
 */
export function getSimpleFormatConfig(docType: SimpleDocType): SimpleNumberFormatConfig {
  switch (docType) {
    case 'EQP':
      return { prefix: 'EQP', sequenceLength: 4 };
    case 'PROD':
      return { prefix: 'PROD', sequenceLength: 4 };
    default:
      throw new Error(`Unknown simple document type: ${docType}`);
  }
}

/**
 * Scan existing Equipment / Product records to find the current max sequence
 * for a simple docType. Used only once per docType to seed the DocumentCounter
 * on first deployment — prevents collisions with pre-existing codes.
 */
async function getMaxExistingSimpleSequence(
  tx: Prisma.TransactionClient,
  docType: SimpleDocType,
  config: SimpleNumberFormatConfig
): Promise<number> {
  const prefix = config.prefix;
  let codes: string[] = [];

  if (docType === 'EQP') {
    const records = await tx.equipment.findMany({
      where: { code: { startsWith: `${prefix}-` } },
      select: { code: true },
    });
    codes = records.map((r) => r.code);
  } else if (docType === 'PROD') {
    const records = await tx.product.findMany({
      where: { code: { startsWith: `${prefix}-` } },
      select: { code: true },
    });
    codes = records.map((r) => r.code);
  }

  let maxSequence = 0;
  for (const code of codes) {
    const suffix = code.slice(prefix.length + 1); // strip 'EQP-' or 'PROD-'
    const seq = parseInt(suffix, 10);
    if (!isNaN(seq) && seq > maxSequence) {
      maxSequence = seq;
    }
  }

  return maxSequence;
}

/**
 * Generate the next number for simple (non-FY) document types.
 * Format: PREFIX-NNNN (e.g., EQP-0003, PROD-0042)
 *
 * Uses an atomic DocumentCounter row (upsert + increment inside a Serializable
 * transaction) — eliminates the read-then-write race condition that could
 * produce duplicate codes under concurrent requests.
 *
 * On first use per docType, seeds the counter from the highest existing
 * sequence so pre-migration codes are never re-used.
 */
export async function getNextSimpleNumber(docType: SimpleDocType): Promise<string> {
  const config = getSimpleFormatConfig(docType);
  const financialYear = '-'; // placeholder — simple types have no financial year

  const counter = await prisma.$transaction(async (tx) => {
    const existing = await tx.documentCounter.findUnique({
      where: { docType_financialYear: { docType: config.prefix, financialYear } },
    });

    if (existing) {
      return tx.documentCounter.update({
        where: { docType_financialYear: { docType: config.prefix, financialYear } },
        data: { lastSequence: { increment: 1 } },
      });
    }

    // Counter does not exist yet — seed from the max existing sequence
    const maxSeq = await getMaxExistingSimpleSequence(tx, docType, config);

    return tx.documentCounter.create({
      data: { docType: config.prefix, financialYear, lastSequence: maxSeq + 1 },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  const sequencePadded = counter.lastSequence.toString().padStart(config.sequenceLength, '0');
  return `${config.prefix}-${sequencePadded}`;
}

/**
 * Generate a preview of the next number without checking the database
 * Useful for displaying to users before they save
 */
export function getNumberPreview(
  docType: DocType,
  nextSequence: number,
  financialYear?: string
): string {
  const config = getFormatConfig(docType);
  const fy = financialYear || getFinancialYear();
  const sequencePadded = nextSequence.toString().padStart(config.sequenceLength, '0');

  return `${config.prefix}/${fy}/${sequencePadded}`;
}

/**
 * Parse a document number to extract components
 * Returns null if the number format is invalid
 */
export function parseDocumentNumber(
  docType: DocType,
  number: string
): { prefix: string; financialYear: string; sequence: number } | null {
  if (!number) {
    return null;
  }
  const config = getFormatConfig(docType);
  const parts = number.split(config.separator);

  if (parts.length !== 3) {
    return null;
  }

  const [prefix, financialYear = '', sequenceStr = ''] = parts;

  if (prefix !== config.prefix) {
    return null;
  }

  const sequence = parseInt(sequenceStr, 10);
  if (isNaN(sequence)) {
    return null;
  }

  return { prefix, financialYear, sequence };
}
