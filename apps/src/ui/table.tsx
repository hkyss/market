import type { ReactNode } from "react";
import { cn } from "./cn";

export interface Column<T> {
  key: string;
  header: ReactNode;
  align?: "start" | "end";
  width?: string;
  cell: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
  caption?: string;
}

/**
 * One table for every admin list. Column definitions carry their own cell
 * renderer, so a new screen adds data rather than markup.
 */
export function DataTable<T>({ columns, rows, rowKey, empty, caption }: DataTableProps<T>) {
  if (rows.length === 0 && empty) {
    return <>{empty}</>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
      <table className="w-full border-collapse text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="border-b border-[var(--line)] bg-[var(--surface-sunken)]">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                style={column.width ? { width: column.width } : undefined}
                className={cn(
                  "whitespace-nowrap px-4 py-2.5 text-2xs font-medium uppercase tracking-wide text-[var(--content-muted)]",
                  column.align === "end" ? "text-right" : "text-left"
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-[var(--line)] last:border-0 hover:bg-[var(--surface-sunken)]/60"
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    "px-4 py-3 align-middle",
                    column.align === "end" ? "text-right" : "text-left"
                  )}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface PaginationProps {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}

export function Pagination({ page, pageCount, hrefFor }: PaginationProps) {
  if (pageCount <= 1) return null;
  const pages = pageWindow(page, pageCount);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1">
      {pages.map((entry, index) =>
        entry === null ? (
          <span key={`gap-${index}`} className="px-2 text-sm text-[var(--content-subtle)]">
            &hellip;
          </span>
        ) : (
          <a
            key={entry}
            href={hrefFor(entry)}
            aria-current={entry === page ? "page" : undefined}
            className={cn(
              "flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm transition-colors",
              entry === page
                ? "bg-[var(--surface-inverse)] text-[var(--content-inverse)]"
                : "text-[var(--content-muted)] hover:bg-[var(--surface-sunken)]"
            )}
          >
            {entry}
          </a>
        )
      )}
    </nav>
  );
}

/**
 * First, last, and a window around the current page; gaps become ellipses. The
 * five entries are built directly rather than by walking every page, so a
 * catalog with a hundred thousand pages costs the same as one with ten.
 */
function pageWindow(page: number, pageCount: number): (number | null)[] {
  const kept = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((entry) => entry >= 1 && entry <= pageCount)
    .sort((left, right) => left - right);

  const result: (number | null)[] = [];
  let lastKept = 0;
  for (const entry of kept) {
    if (lastKept && entry - lastKept > 1) result.push(null);
    result.push(entry);
    lastKept = entry;
  }
  return result;
}
