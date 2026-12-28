import type { PaginationMeta } from "@klozon-ai/core";

export function parsePage(value: string | null): number | null {
  if (value === null || value === "") return 1;
  if (!/^[1-9]\d*$/.test(value)) return null;
  const page = Number(value);
  return Number.isSafeInteger(page) ? page : null;
}

/** Paginate an in-memory collection into a PaginationMeta shape. */
export function paginateItems<T>(items: T[], page: number, pageSize: number): { items: T[]; pagination: PaginationMeta } {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    pagination: { page: safePage, pageSize, pageCount, total },
  };
}
