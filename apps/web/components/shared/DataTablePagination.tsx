"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTableParams } from "@/lib/nuqs";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

interface DataTablePaginationProps {
  total: number;
}

export function DataTablePagination({ total }: DataTablePaginationProps) {
  const [{ page, limit }, setParams] = useTableParams();

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  function goTo(next: number) {
    setParams({ page: next }, { history: "push" });
  }

  return (
    <div className="flex items-center justify-between px-1 py-3">
      {/* Rows per page */}
      <div className="flex items-center gap-2">
        <span className="text-small text-[var(--color-foreground-muted)] whitespace-nowrap">
          Rows per page
        </span>
        <Select
          value={String(limit)}
          onValueChange={(v) => setParams({ limit: Number(v), page: 1 })}
        >
          <SelectTrigger className="h-8 w-[70px] text-small">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map((n) => (
              <SelectItem key={n} value={String(n)} className="text-small">
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Page info + navigation */}
      <div className="flex items-center gap-4">
        <span className="text-small text-[var(--color-foreground-muted)] tabular-nums">
          {total === 0 ? "No results" : `${from}–${to} of ${total}`}
        </span>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => goTo(1)}
            disabled={page <= 1}
            aria-label="First page"
          >
            <ChevronsLeft size={14} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => goTo(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={14} />
          </Button>

          <span className="text-small text-[var(--color-foreground-muted)] px-2 tabular-nums">
            {page} / {totalPages}
          </span>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => goTo(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
          >
            <ChevronRight size={14} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => goTo(totalPages)}
            disabled={page >= totalPages}
            aria-label="Last page"
          >
            <ChevronsRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  );
}
