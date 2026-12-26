"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Search, X, SlidersHorizontal, Columns3 } from "lucide-react";
import { Table } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTableParams } from "@/lib/nuqs";
import { useDebounce } from "@/hooks/useDebounce";

export interface FilterDef {
  key: string;
  label: string;
  options: { label: string; value: string }[];
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  value: string;
  onClear: () => void;
}

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  searchPlaceholder?: string;
  filters?: FilterDef[];
  actions?: ReactNode;
  activeFilters?: ActiveFilterChip[];
  total?: number;
  isLoading?: boolean;
}

export function DataTableToolbar<TData>({
  table,
  searchPlaceholder = "Search…",
  filters = [],
  actions,
  activeFilters = [],
  total,
  isLoading = false,
}: DataTableToolbarProps<TData>) {
  const [params, setParams] = useTableParams();
  const { search } = params;

  const [localSearch, setLocalSearch] = useState(search);
  const debouncedSearch = useDebounce(localSearch, 300);

  // Sync debounced value → URL
  useEffect(() => {
    if (debouncedSearch !== search) {
      setParams({ search: debouncedSearch, page: 1 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Sync URL → local (e.g. back-button navigation)
  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  // Active filter values from URL params (keyed by FilterDef.key)
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});

  function setFilter(key: string, value: string) {
    const next = { ...filterValues };
    if (value === "") {
      delete next[key];
    } else {
      next[key] = value;
    }
    setFilterValues(next);
    // Each filter key is a separate URL param — we store them outside the 5 core params
    // The parent query hook reads them via useQueryState per key
  }

  const hasActiveFilters = Object.keys(filterValues).length > 0 || activeFilters.length > 0;
  const hasSearch = localSearch.length > 0;

  return (
    <div className="space-y-2 pb-3">
      {/* Row 1: search + filters + column visibility + actions */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-[360px]">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-foreground-subtle)]"
            aria-hidden="true"
          />
          <Input
            placeholder={searchPlaceholder}
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="h-8 pl-8 text-small"
            aria-label="Search"
          />
          {localSearch && (
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground)]"
              onClick={() => setLocalSearch("")}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Per-column filter dropdowns */}
        {filters.map((f) => (
          <Select
            key={f.key}
            value={filterValues[f.key] ?? ""}
            onValueChange={(v) => setFilter(f.key, v)}
          >
            <SelectTrigger className="h-8 w-auto min-w-[120px] gap-1 text-small">
              <SlidersHorizontal size={12} aria-hidden="true" />
              <SelectValue placeholder={f.label} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="" className="text-small text-[var(--color-foreground-muted)]">
                All {f.label}
              </SelectItem>
              {f.options.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-small">
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ))}

        {/* Column visibility */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-small">
              <Columns3 size={13} aria-hidden="true" />
              Columns
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel className="text-caption">Toggle columns</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {table
              .getAllColumns()
              .filter((col) => col.getCanHide())
              .map((col) => (
                <DropdownMenuCheckboxItem
                  key={col.id}
                  className="text-small capitalize"
                  checked={col.getIsVisible()}
                  onCheckedChange={(v) => col.toggleVisibility(v)}
                >
                  {typeof col.columnDef.header === "string"
                    ? col.columnDef.header
                    : col.id}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Spacer + custom action buttons */}
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </div>

      {/* Row 2: active filter chips + result count */}
      {(hasSearch || hasActiveFilters || (!isLoading && typeof total === "number")) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {hasSearch && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 py-0.5 text-caption text-[var(--color-foreground-muted)]">
              Search: <span className="font-medium text-[var(--color-foreground)]">&quot;{localSearch}&quot;</span>
              <button
                onClick={() => setLocalSearch("")}
                className="ml-0.5 hover:text-[var(--color-foreground)]"
                aria-label="Remove search filter"
              >
                <X size={11} />
              </button>
            </span>
          )}
          {Object.entries(filterValues).map(([key, value]) => {
            const def = filters.find((f) => f.key === key);
            const label = def?.options.find((o) => o.value === value)?.label ?? value;
            return (
              <span
                key={key}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 py-0.5 text-caption text-[var(--color-foreground-muted)]"
              >
                {def?.label ?? key}:{" "}
                <span className="font-medium text-[var(--color-foreground)]">{label}</span>
                <button
                  onClick={() => setFilter(key, "")}
                  className="ml-0.5 hover:text-[var(--color-foreground)]"
                  aria-label={`Remove ${def?.label ?? key} filter`}
                >
                  <X size={11} />
                </button>
              </span>
            );
          })}
          {activeFilters.map((f) => (
            <span
              key={f.key}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 py-0.5 text-caption text-[var(--color-foreground-muted)]"
            >
              {f.label}:{" "}
              <span className="font-medium text-[var(--color-foreground)]">{f.value}</span>
              <button
                onClick={f.onClear}
                className="ml-0.5 hover:text-[var(--color-foreground)]"
                aria-label={`Remove ${f.label} filter`}
              >
                <X size={11} />
              </button>
            </span>
          ))}
          {(hasSearch || hasActiveFilters) && (
            <button
              onClick={() => {
                setLocalSearch("");
                setFilterValues({});
                activeFilters.forEach((f) => f.onClear());
              }}
              className="text-caption text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground)] underline"
            >
              Clear all
            </button>
          )}
          {!isLoading && typeof total === "number" && (
            <span className="ml-auto text-caption tabular-nums text-[var(--color-foreground-muted)]">
              {total === 0 ? "No results" : `${total.toLocaleString()} ${total === 1 ? "result" : "results"}`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
