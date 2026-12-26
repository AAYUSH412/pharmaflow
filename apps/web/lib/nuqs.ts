"use client";

import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

export const tableParserMap = {
  page: parseAsInteger.withDefault(1),
  limit: parseAsInteger.withDefault(20),
  search: parseAsString.withDefault(""),
  sort: parseAsString.withDefault(""),
  sortDir: parseAsString.withDefault("asc"),
};

export type TableParams = {
  page: number;
  limit: number;
  search: string;
  sort: string;
  sortDir: "asc" | "desc";
};

/**
 * Read/write all DataTable URL params at once.
 * Use in list-page query hooks to build the API request params.
 *
 * const [params, setParams] = useTableParams()
 * const { data } = useSuppliers(params)
 */
export function useTableParams() {
  return useQueryStates(tableParserMap, { history: "replace" });
}
