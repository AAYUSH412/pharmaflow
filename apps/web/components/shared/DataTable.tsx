"use client";

import { type ReactNode, useState } from "react";
import {
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTableParams } from "@/lib/nuqs";
import { DataTableToolbar, type FilterDef } from "./DataTableToolbar";
import { DataTablePagination } from "./DataTablePagination";

// ─── Column meta extension ────────────────────────────────────────────────────
declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    align?: "left" | "center" | "right";
    mono?: boolean;   // font-mono tabular-nums (money / codes)
    nowrap?: boolean; // whitespace-nowrap
  }
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface DataTableProps<TData> {
  columns: ColumnDef<TData>[];
  data: TData[];
  total: number;
  isLoading?: boolean;
  emptyState?: ReactNode;
  onRowClick?: (row: TData) => void;
  searchPlaceholder?: string;
  filters?: FilterDef[];
  activeFilters?: import("./DataTableToolbar").ActiveFilterChip[];
  actions?: ReactNode;
  className?: string;
}

// ─── Skeleton rows ────────────────────────────────────────────────────────────
const SKELETON_WIDTHS = ["w-24", "w-32", "w-20", "w-28", "w-16", "w-36"];

function SkeletonRows({ rows, cols }: { rows: number; cols: number }) {
  return Array.from({ length: rows }).map((_, ri) => (
    <tr key={ri} className="border-b border-[var(--color-border)]">
      {Array.from({ length: cols }).map((_, ci) => (
        <td key={ci} className="px-4 py-3">
          <div
            className={cn(
              "h-3.5 animate-pulse rounded-sm bg-[var(--color-surface-muted)]",
              SKELETON_WIDTHS[(ri * cols + ci) % SKELETON_WIDTHS.length],
            )}
          />
        </td>
      ))}
    </tr>
  ));
}

// ─── Component ────────────────────────────────────────────────────────────────
export function DataTable<TData>({
  columns,
  data,
  total,
  isLoading = false,
  emptyState,
  onRowClick,
  searchPlaceholder,
  filters,
  activeFilters,
  actions,
  className,
}: DataTableProps<TData>) {
  const [params, setParams] = useTableParams();
  const { sort, sortDir, limit } = params;

  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

  const sorting: SortingState = sort ? [{ id: sort, desc: sortDir === "desc" }] : [];

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnVisibility },
    manualSorting: true,
    manualPagination: true,
    pageCount: Math.ceil(total / limit),
    onColumnVisibilityChange: setColumnVisibility,
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      if (next.length === 0) {
        setParams({ sort: "", sortDir: "asc", page: 1 });
      } else {
        setParams({
          sort: next[0].id,
          sortDir: next[0].desc ? "desc" : "asc",
          page: 1,
        });
      }
    },
    getCoreRowModel: getCoreRowModel(),
  });

  const skeletonRows = Math.min(limit, 8);
  const visibleCols = table.getVisibleLeafColumns().length;
  const isEmpty = !isLoading && data.length === 0;

  return (
    <div className={cn("space-y-0", className)}>
      <DataTableToolbar
        table={table}
        searchPlaceholder={searchPlaceholder}
        filters={filters}
        activeFilters={activeFilters}
        actions={actions}
        total={total}
        isLoading={isLoading}
      />

      {/* Table */}
      <div className="rounded-lg border border-[var(--color-border)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full caption-bottom">
            {/* Head — sticky below the 56px TopBar so it remains visible on page scroll */}
            <thead className="bg-[var(--color-surface-muted)] sticky z-10">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b border-[var(--color-border)]">
                  {hg.headers.map((header) => {
                    const meta = header.column.columnDef.meta;
                    const canSort = header.column.getCanSort();
                    const sorted = header.column.getIsSorted();

                    return (
                      <th
                        key={header.id}
                        scope="col"
                        style={{ width: header.getSize() !== 150 ? header.getSize() : undefined }}
                        className={cn(
                          "h-8 px-4 text-caption font-medium uppercase tracking-wide text-[var(--color-foreground-subtle)] select-none",
                          meta?.align === "right" && "text-right",
                          meta?.align === "center" && "text-center",
                          !meta?.align && "text-left",
                        )}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            className="inline-flex items-center gap-1 hover:text-[var(--color-foreground)] transition-colors duration-75"
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === "asc" ? (
                              <ArrowUp size={11} />
                            ) : sorted === "desc" ? (
                              <ArrowDown size={11} />
                            ) : (
                              <ArrowUpDown size={11} className="opacity-40" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>

            {/* Body */}
            <tbody className="bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
              {isLoading ? (
                <SkeletonRows rows={skeletonRows} cols={visibleCols} />
              ) : isEmpty ? (
                <tr>
                  <td colSpan={visibleCols} className="py-0">
                    {emptyState ?? (
                      <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 text-[var(--color-foreground-muted)]">
                        <p className="text-small">No results found.</p>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    className={cn(
                      "h-12 transition-colors duration-75",
                      onRowClick && "cursor-pointer hover:bg-[var(--color-surface-muted)]",
                    )}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const meta = cell.column.columnDef.meta;
                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            "px-4 py-0 text-body text-[var(--color-foreground)]",
                            meta?.align === "right" && "text-right",
                            meta?.align === "center" && "text-center",
                            meta?.mono && "font-mono tabular-nums",
                            meta?.nowrap && "whitespace-nowrap",
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      <DataTablePagination total={total} />
    </div>
  );
}
