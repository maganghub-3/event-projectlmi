"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Kerangka tabel data umum (HTML <table> semantik + Tailwind).
 * Mendukung header sticky saat gulir vertikal, gulir mendatar pada layar sempit,
 * kolom pertama menempel di kiri (stickyLeft), <caption> tersembunyi visual,
 * dan fokus keyboard yang jelas.
 */
export function DataTable({
  caption,
  children,
  className,
  scrollClassName,
  tableClassName,
}) {
  return (
    <div
      className={cn(
        "relative w-full max-w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs",
        className
      )}
    >
      <div
        className={cn(
          "relative max-h-[calc(100vh-19rem)] min-h-72 w-full max-w-full overflow-x-auto overflow-y-auto overscroll-x-contain",
          scrollClassName
        )}
      >
        <table
          className={cn(
            "w-full border-collapse text-left text-xs",
            tableClassName
          )}
        >
          {caption && <caption className="sr-only">{caption}</caption>}
          {children}
        </table>
      </div>
    </div>
  );
}

export function DataTableHead({ children, className }) {
  return <thead className={className}>{children}</thead>;
}

export function DataTableBody({ children, className }) {
  return (
    <tbody className={cn("divide-y divide-slate-100", className)}>
      {children}
    </tbody>
  );
}

export function DataTableTh({
  children,
  className,
  align = "left",
  stickyLeft = false,
  ...props
}) {
  const alignCls =
    align === "right"
      ? "text-right"
      : align === "center"
      ? "text-center"
      : "text-left";

  return (
    <th
      scope="col"
      className={cn(
        "sticky top-0 border-b border-slate-200 bg-slate-50 px-3.5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-700 select-none",
        stickyLeft
          ? "left-0 z-30 border-r border-slate-200/80 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.1)] lg:border-r-0 lg:shadow-none"
          : "z-10",
        alignCls,
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function DataTableSortableTh({
  label,
  columnKey,
  sortBy,
  sortDir,
  onSort,
  align = "left",
  stickyLeft = false,
  className,
}) {
  const isActive = sortBy === columnKey;
  const ariaSort = isActive
    ? sortDir === "asc"
      ? "ascending"
      : "descending"
    : "none";

  const justifyCls =
    align === "right"
      ? "justify-end text-right"
      : align === "center"
      ? "justify-center text-center"
      : "justify-start text-left";

  return (
    <DataTableTh
      align={align}
      stickyLeft={stickyLeft}
      aria-sort={ariaSort}
      className={className}
    >
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        className={cn(
          "group inline-flex w-full items-center gap-1.5 rounded-md px-1 py-0.5 font-bold uppercase tracking-wider transition hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 cursor-pointer",
          justifyCls,
          isActive ? "text-slate-950" : "text-slate-700"
        )}
      >
        <span>{label}</span>
        {isActive ? (
          sortDir === "asc" ? (
            <ArrowUp
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-brand-700"
            />
          ) : (
            <ArrowDown
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-brand-700"
            />
          )
        ) : (
          <ArrowUpDown
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-slate-500 transition group-hover:text-slate-800"
          />
        )}
      </button>
    </DataTableTh>
  );
}

export function DataTableRow({
  children,
  className,
  interactive = false,
  muted = false,
  onClick,
  ...props
}) {
  return (
    <tr
      onClick={onClick}
      className={cn(
        "group transition-colors",
        muted
          ? "bg-slate-50/60 cursor-default"
          : interactive
          ? "bg-white hover:bg-slate-50 cursor-pointer"
          : "bg-white",
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

export function DataTableCell({
  children,
  className,
  stickyLeft = false,
  mutedRow = false,
  ...props
}) {
  return (
    <td
      className={cn(
        "px-3.5 py-3 align-middle",
        stickyLeft &&
          cn(
            "sticky left-0 z-10 border-r border-slate-100 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.08)] lg:border-r-0 lg:shadow-none",
            mutedRow
              ? "bg-slate-50"
              : "bg-white group-hover:bg-slate-50"
          ),
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}
