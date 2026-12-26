"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR } from "@/lib/format";
import type { MonthlyRevenuePoint } from "@/types/dashboard";

function RevenueTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 shadow-[var(--shadow-md)]">
      <p className="text-caption font-medium text-[var(--color-foreground-muted)]">{label}</p>
      <p className="font-mono text-small font-semibold text-[var(--color-foreground)]">
        {formatINR(payload[0]?.value ?? 0)}
      </p>
    </div>
  );
}

interface Props {
  data: MonthlyRevenuePoint[] | undefined;
  financialYear: string | undefined;
  isLoading: boolean;
}

export function RevenueChart({ data, financialYear, isLoading }: Props) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-h3 font-semibold text-[var(--color-foreground)]">Revenue</h2>
          {financialYear && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">FY {financialYear}</p>
          )}
        </div>
        <BarChart3 size={16} className="text-[var(--color-foreground-subtle)]" aria-hidden="true" />
      </div>

      {isLoading ? (
        <Skeleton className="h-52 w-full" />
      ) : (
        <ResponsiveContainer width="100%" height={208}>
          <BarChart data={data ?? []} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--color-border)"
              vertical={false}
            />
            <XAxis
              dataKey="monthName"
              tick={{ fontSize: 11, fill: "var(--color-foreground-subtle)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v: number) =>
                v >= 100000
                  ? `₹${(v / 100000).toFixed(0)}L`
                  : v >= 1000
                  ? `₹${(v / 1000).toFixed(0)}K`
                  : `₹${v}`
              }
              tick={{ fontSize: 11, fill: "var(--color-foreground-subtle)" }}
              axisLine={false}
              tickLine={false}
              width={52}
            />
            <Tooltip content={<RevenueTooltip />} cursor={{ fill: "var(--color-surface-muted)" }} />
            <Bar
              dataKey="revenue"
              fill="var(--color-primary)"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
