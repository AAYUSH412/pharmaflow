"use client";

import { AlertCircle, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { UnpaidInvoice, UnpaidPO } from "@/types/payment";

import { Button } from "@/components/ui/button";

// ─── Shared amount input ──────────────────────────────────────────────────────

interface AmountInputProps {
  value: string;
  max: number;
  onChange: (v: string) => void;
}

function AmountInput({ value, max, onChange }: AmountInputProps) {
  const num = Number(value) || 0;
  const isOver = num > max + 0.001;
  const isFilled = Math.abs(num - max) < 0.001 && num > 0;
  return (
    <div className="flex flex-col items-end gap-0.5">
      <div className="flex items-center gap-1.5">
        {!isFilled && max > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-caption text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground)]"
            onClick={() => onChange(String(max))}
          >
            Fill
          </Button>
        )}
        <Input
          type="number"
          min={0}
          max={max}
          step="0.01"
          placeholder="0.00"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-8 w-28 text-right font-mono text-small",
            isOver && "border-[var(--color-danger)]",
          )}
          aria-invalid={isOver}
        />
      </div>
      {isOver && (
        <span className="flex items-center gap-1 text-caption text-[var(--color-danger)]">
          <AlertTriangle size={10} aria-hidden="true" />
          Max {formatINR(max)}
        </span>
      )}
    </div>
  );
}

// ─── Invoice Allocation Table ─────────────────────────────────────────────────

interface InvoiceAllocationTableProps {
  invoices: UnpaidInvoice[];
  amounts: Record<string, string>;
  onAmountChange: (invoiceId: string, value: string) => void;
}

export function InvoiceAllocationTable({ invoices, amounts, onAmountChange }: InvoiceAllocationTableProps) {
  if (invoices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
        <AlertCircle size={24} className="text-[var(--color-foreground-subtle)] mb-2" aria-hidden="true" />
        <p className="text-small font-medium text-[var(--color-foreground)]">No outstanding invoices</p>
        <p className="text-caption text-[var(--color-foreground-subtle)] mt-1">
          This customer has no unpaid FINALIZED invoices.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--color-border)] overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
            <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Invoice #
            </th>
            <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Due Date
            </th>
            <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Invoice Total
            </th>
            <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Outstanding
            </th>
            <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Paying Now (Rs.)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {invoices.map((inv) => (
            <tr key={inv.id} className="hover:bg-[var(--color-surface-muted)] transition-colors">
              <td className="px-4 py-3">
                <span className="font-mono text-small font-medium">{inv.invoiceNumber}</span>
              </td>
              <td className="px-4 py-3">
                {inv.dueDate ? (
                  <span className={cn(
                    "text-small",
                    inv.isOverdue && "font-medium text-[var(--color-danger)]",
                  )}>
                    {formatDate(inv.dueDate)}
                    {inv.isOverdue && " · Overdue"}
                  </span>
                ) : (
                  <span className="text-small text-[var(--color-foreground-subtle)]">—</span>
                )}
              </td>
              <td className="px-4 py-3 text-right font-mono text-small">{formatINR(inv.totalAmount)}</td>
              <td className="px-4 py-3 text-right">
                <span className={cn(
                  "font-mono text-small font-medium",
                  inv.isOverdue
                    ? "text-[var(--color-danger)]"
                    : "text-[var(--color-foreground)]",
                )}>
                  {formatINR(inv.outstanding)}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end">
                  <AmountInput
                    value={amounts[inv.id] ?? ""}
                    max={inv.outstanding}
                    onChange={(v) => onAmountChange(inv.id, v)}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── PO Allocation Table ──────────────────────────────────────────────────────

interface POAllocationTableProps {
  pos: UnpaidPO[];
  amounts: Record<string, string>;
  onAmountChange: (poId: string, value: string) => void;
}

export function POAllocationTable({ pos, amounts, onAmountChange }: POAllocationTableProps) {
  if (pos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
        <AlertCircle size={24} className="text-[var(--color-foreground-subtle)] mb-2" aria-hidden="true" />
        <p className="text-small font-medium text-[var(--color-foreground)]">No outstanding purchase orders</p>
        <p className="text-caption text-[var(--color-foreground-subtle)] mt-1">
          This supplier has no unpaid purchase orders.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--color-border)] overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
            <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              PO #
            </th>
            <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Status
            </th>
            <th className="px-4 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Order Date
            </th>
            <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              PO Total
            </th>
            <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Outstanding
            </th>
            <th className="px-4 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
              Paying Now (Rs.)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {pos.map((po) => {
            const total = po.totalValue ?? po.subtotal;
            return (
              <tr key={po.id} className="hover:bg-[var(--color-surface-muted)] transition-colors">
                <td className="px-4 py-3">
                  <span className="font-mono text-small font-medium">{po.poNumber}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="text-small text-[var(--color-foreground-muted)]">{po.status}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="text-small">{formatDate(po.orderDate)}</span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-small">{formatINR(total)}</td>
                <td className="px-4 py-3 text-right font-mono text-small font-medium">
                  {formatINR(po.outstanding)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end">
                    <AmountInput
                      value={amounts[po.id] ?? ""}
                      max={po.outstanding}
                      onChange={(v) => onAmountChange(po.id, v)}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
