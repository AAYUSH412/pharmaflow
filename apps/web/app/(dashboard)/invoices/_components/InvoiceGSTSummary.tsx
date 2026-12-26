"use client";

import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { GSTTotals } from "@/lib/gst";

interface InvoiceGSTSummaryProps {
  totals: GSTTotals;
  className?: string;
}

export function InvoiceGSTSummary({ totals, className }: InvoiceGSTSummaryProps) {
  const {
    subtotal, discount, discountedSubtotal, breakdowns,
    cgstTotal, sgstTotal, igstTotal, gstTotal, shipping, total, isIntraState,
  } = totals;

  return (
    <div className={cn(
      "rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] divide-y divide-[var(--color-border)]",
      className,
    )}>
      <div className="px-5 py-3">
        <p className="text-small font-semibold text-[var(--color-foreground)]">GST Summary</p>
        <p className="text-caption text-[var(--color-foreground-subtle)]">
          {isIntraState ? "Intra-state supply — CGST + SGST" : "Inter-state supply — IGST"}
        </p>
      </div>

      <div className="px-5 py-4 space-y-2">
        <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
          <span>Subtotal</span>
          <span className="font-mono">{formatINR(subtotal)}</span>
        </div>

        {discount > 0 && (
          <div className="flex justify-between text-small text-[var(--color-danger-foreground)]">
            <span>Discount</span>
            <span className="font-mono">−{formatINR(discount)}</span>
          </div>
        )}

        {discount > 0 && (
          <div className="flex justify-between text-small text-[var(--color-foreground-muted)] border-t border-[var(--color-border)] pt-2">
            <span>Taxable value</span>
            <span className="font-mono">{formatINR(discountedSubtotal)}</span>
          </div>
        )}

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

        <div className="flex justify-between text-small text-[var(--color-foreground-muted)] border-t border-[var(--color-border)] pt-2">
          <span>Total GST</span>
          <span className="font-mono">
            {isIntraState
              ? `CGST ${formatINR(cgstTotal)} + SGST ${formatINR(sgstTotal)}`
              : `IGST ${formatINR(igstTotal)}`}
          </span>
        </div>

        {shipping > 0 && (
          <div className="flex justify-between text-small text-[var(--color-foreground-muted)]">
            <span>Shipping</span>
            <span className="font-mono">{formatINR(shipping)}</span>
          </div>
        )}
      </div>

      <div className="px-5 py-4 flex justify-between items-center">
        <span className="text-body font-semibold text-[var(--color-foreground)]">Total</span>
        <span className="font-mono text-h2 font-semibold text-[var(--color-foreground)]">
          {formatINR(total)}
        </span>
      </div>
    </div>
  );
}
