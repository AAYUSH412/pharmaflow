function r2(n: number) { return Math.round(n * 100) / 100; }

export interface GSTBreakdown {
  rate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
}

export interface GSTTotals {
  subtotal: number;
  discount: number;
  discountedSubtotal: number;
  breakdowns: GSTBreakdown[];
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  gstTotal: number;
  shipping: number;
  total: number;
  isIntraState: boolean;
}

export function computeGST(
  items: Array<{ quantity?: number | null; unitPrice?: number | null; gstRate?: number | null }>,
  discount: number,
  shipping: number,
  isIntraState: boolean,
): GSTTotals {
  const subtotal = items.reduce((s, i) => s + r2((Number(i.quantity) || 0) * (Number(i.unitPrice) || 0)), 0);
  const discountAmt = Math.min(discount, subtotal);
  const discountedSubtotal = r2(subtotal - discountAmt);

  // Group raw taxable amounts by rate first, then apply discount at group level
  // to avoid floating-point drift from per-item proportional allocation
  const rawByRate = new Map<number, number>();
  for (const item of items) {
    const taxable = r2((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0));
    const rate = Number(item.gstRate) || 18;
    rawByRate.set(rate, r2((rawByRate.get(rate) ?? 0) + taxable));
  }

  const rateMap = new Map<number, GSTBreakdown>();
  for (const [rate, groupTaxable] of rawByRate) {
    const discountedTaxable = subtotal > 0 ? r2(groupTaxable * (1 - discountAmt / subtotal)) : groupTaxable;
    const breakdown: GSTBreakdown = { rate, taxableValue: discountedTaxable, cgst: 0, sgst: 0, igst: 0 };
    if (isIntraState) {
      breakdown.cgst = r2(discountedTaxable * rate / 200);
      breakdown.sgst = r2(discountedTaxable * rate / 200);
    } else {
      breakdown.igst = r2(discountedTaxable * rate / 100);
    }
    rateMap.set(rate, breakdown);
  }

  const breakdowns = [...rateMap.values()].filter((b) => b.taxableValue > 0).sort((a, b) => a.rate - b.rate);
  const cgstTotal = r2(breakdowns.reduce((s, b) => s + b.cgst, 0));
  const sgstTotal = r2(breakdowns.reduce((s, b) => s + b.sgst, 0));
  const igstTotal = r2(breakdowns.reduce((s, b) => s + b.igst, 0));
  const gstTotal = r2(cgstTotal + sgstTotal + igstTotal);
  const total = r2(discountedSubtotal + gstTotal + shipping);

  return { subtotal, discount: discountAmt, discountedSubtotal, breakdowns, cgstTotal, sgstTotal, igstTotal, gstTotal, shipping, total, isIntraState };
}
