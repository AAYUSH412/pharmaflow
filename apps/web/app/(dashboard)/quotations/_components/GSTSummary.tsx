"use client";

import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { QuotationItemFormValues } from "@/schemas/quotation";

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
  items: Array<Partial<QuotationItemFormValues>>,
  discount: number,
  shipping: number,
  isIntraState: boolean,
): GSTTotals {
  const subtotal = items.reduce((s, i) => s + r2((Number(i.quantity) || 0) * (Number(i.unitPrice) || 0)), 0);
  const discountAmt = Math.min(discount, subtotal);
  const discountedSubtotal = r2(subtotal - discountAmt);

  // Per-rate breakdown
  const rateMap = new Map<number, GSTBreakdown>();
  for (const item of items) {
    const taxable = r2((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0));
    const discountedTaxable = subtotal > 0 ? r2(taxable * (1 - discountAmt / subtotal)) : taxable;
    const rate = Number(item.gstRate) || 18;
    const existing = rateMap.get(rate) ?? { rate, taxableValue: 0, cgst: 0, sgst: 0, igst: 0 };
    existing.taxableValue = r2(existing.taxableValue + discountedTaxable);
    if (isIntraState) {
      existing.cgst = r2(existing.cgst + discountedTaxable * rate / 200);
      existing.sgst = r2(existing.sgst + discountedTaxable * rate / 200);
    } else {
      existing.igst = r2(existing.igst + discountedTaxable * rate / 100);
    }
    rateMap.set(rate, existing);
  }

  const breakdowns = [...rateMap.values()].filter((b) => b.taxableValue > 0).sort((a, b) => a.rate - b.rate);
  const cgstTotal = r2(breakdowns.reduce((s, b) => s + b.cgst, 0));
  const sgstTotal = r2(breakdowns.reduce((s, b) => s + b.sgst, 0));
  const igstTotal = r2(breakdowns.reduce((s, b) => s + b.igst, 0));
  const gstTotal = r2(cgstTotal + sgstTotal + igstTotal);
  const total = r2(discountedSubtotal + gstTotal + shipping);

  return { subtotal, discount: discountAmt, discountedSubtotal, breakdowns, cgstTotal, sgstTotal, igstTotal, gstTotal, shipping, total, isIntraState };
}

interface GSTSummaryProps {
  totals: GSTTotals;
  className?: string;
}

export function GSTSummary({ totals, className }: GSTSummaryProps) {
  const {
    subtotal, discount, discountedSubtotal, breakdowns,
    cgstTotal, sgstTotal, igstTotal, gstTotal, shipping, total, isIntraState,
  } = totals;

  return (
    <div className={cn("rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] divide-y divide-[var(--color-border)]", className)}>
      {/* Header */}
      <div className="px-5 py-3">
        <p className="text-small font-semibold text-[var(--color-foreground)]">GST Summary</p>
        <p className="text-caption text-[var(--color-foreground-subtle)]">
          {isIntraState ? "Intra-state supply — CGST + SGST" : "Inter-state supply — IGST"}
        </p>
      </div>

      <div className="px-5 py-4 space-y-2">
        {/* Subtotal */}
        <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
          <span>Subtotal</span>
          <span className="font-mono">{formatINR(subtotal)}</span>
        </div>

        {/* Discount */}
        {discount > 0 && (
          <div className="flex justify-between text-small text-[var(--color-danger-foreground)]">
            <span>Discount</span>
            <span className="font-mono">−{formatINR(discount)}</span>
          </div>
        )}

        {/* Taxable value */}
        {discount > 0 && (
          <div className="flex justify-between text-small text-[var(--color-foreground-muted)] border-t border-[var(--color-border)] pt-2">
            <span>Taxable value</span>
            <span className="font-mono">{formatINR(discountedSubtotal)}</span>
          </div>
        )}

        {/* Per-rate breakdowns */}
        {breakdowns.map((b) => (
          <div key={b.rate} className="space-y-1 pl-3 border-l-2 border-[var(--color-border)]">
            <p className="text-caption font-medium text-[var(--color-foreground-subtle)] uppercase tracking-wide">
              GST @ {b.rate}% on {formatINR(b.taxableValue)}
            </p>
            {isIntraState ? (
              <>
                <div className="flex justify-between text-caption text-[var(--color-foreground-muted)]">
                  <span>CGST @ {b.rate / 2}%</span>
                  <span className="font-mono">{formatINR(b.cgst)}</span>
                </div>
                <div className="flex justify-between text-caption text-[var(--color-foreground-muted)]">
                  <span>SGST @ {b.rate / 2}%</span>
                  <span className="font-mono">{formatINR(b.sgst)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-caption text-[var(--color-foreground-muted)]">
                <span>IGST @ {b.rate}%</span>
                <span className="font-mono">{formatINR(b.igst)}</span>
              </div>
            )}
          </div>
        ))}

        {/* GST total */}
        <div className="flex justify-between text-small text-[var(--color-foreground-muted)] border-t border-[var(--color-border)] pt-2">
          <span>Total GST</span>
          <span className="font-mono">
            {isIntraState
              ? `CGST ${formatINR(cgstTotal)} + SGST ${formatINR(sgstTotal)}`
              : `IGST ${formatINR(igstTotal)}`}
          </span>
        </div>

        {/* Shipping */}
        {shipping > 0 && (
          <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
            <span>Shipping</span>
            <span className="font-mono">{formatINR(shipping)}</span>
          </div>
        )}
      </div>

      {/* Total */}
      <div className="px-5 py-4 flex justify-between items-center">
        <span className="text-body font-semibold text-[var(--color-foreground)]">Total</span>
        <span className="font-mono text-h2 font-semibold text-[var(--color-foreground)]">
          {formatINR(total)}
        </span>
      </div>
    </div>
  );
}
