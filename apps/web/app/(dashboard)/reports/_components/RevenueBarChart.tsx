"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR } from "@/lib/format";
import { CHART_COLORS } from "@/lib/chart-tokens";

interface DataPoint {
  name: string;
  Subtotal: number;
  "GST Amount": number;
}

function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-md text-small space-y-1">
      <p className="font-medium text-[var(--color-foreground)]">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
          <span className="text-[var(--color-foreground-muted)]">{p.name}:</span>
          <span className="font-mono font-medium">{formatINR(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

interface Props {
  data: DataPoint[];
}

export function RevenueBarChart({ data }: Props) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 12, fill: "var(--color-foreground-muted)" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 12, fill: "var(--color-foreground-muted)" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
          width={64}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--color-surface-muted)" }} />
        <Legend
          iconType="square"
          iconSize={10}
          wrapperStyle={{ fontSize: "12px", paddingTop: "16px" }}
        />
        <Bar dataKey="Subtotal" fill={CHART_COLORS.primary} radius={[3, 3, 0, 0]} maxBarSize={32} />
        <Bar dataKey="GST Amount" fill={CHART_COLORS.success} radius={[3, 3, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );
}
