"use client";

import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { fyOptions, fyLabel } from "@/lib/financial-year";

interface FYSelectorProps {
  value: string;
  onChange: (fy: string) => void;
  count?: number;
}

export function FYSelector({ value, onChange, count = 4 }: FYSelectorProps) {
  const options = fyOptions(count);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-8 w-[140px] text-small">
        <SelectValue placeholder="Select FY" />
      </SelectTrigger>
      <SelectContent>
        {options.map((fy) => (
          <SelectItem key={fy} value={fy} className="text-small font-mono">
            {fyLabel(fy)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
