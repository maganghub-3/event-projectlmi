"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import { cn } from "@/lib/utils";

/**
 * Komponen pagination umum untuk tabel dashboard (Transaksi, Pengguna, Acara, Pengajuan EO).
 */
export function TablePagination({
  page = 1,
  totalPages = 1,
  pageSize = 10,
  total = 0,
  pageSizeOptions = [10, 25, 50],
  loading = false,
  onPageChange,
  onPageSizeChange,
  selectName = "tablePageSize",
  className,
}) {
  const selectOptions = pageSizeOptions.map((size) => ({
    value: String(size),
    label: `${size} / halaman`,
  }));

  const rangeStart = total > 0 ? (page - 1) * pageSize + 1 : 0;
  const rangeEnd = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label="Navigasi halaman tabel"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-700">
        <span className="whitespace-nowrap font-medium">Tampilkan</span>
        <div className="w-36">
          <FormSelect
            name={selectName}
            value={String(pageSize)}
            onValueChange={(val) => onPageSizeChange?.(Number(val))}
            options={selectOptions}
            aria-label="Jumlah baris per halaman"
            triggerClassName="h-9 rounded-lg border-slate-300 text-xs text-slate-800"
          />
        </div>
        {!loading && total > 0 && (
          <span className="text-slate-600 tabular-nums">
            Menampilkan {rangeStart}–{rangeEnd} dari {total}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          rounded="lg"
          disabled={loading || page <= 1}
          onClick={() => onPageChange?.(Math.max(1, page - 1))}
          leftIcon={<ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />}
          className="h-9 px-2.5 sm:px-3 text-slate-700 hover:translate-y-0 focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          Sebelumnya
        </Button>

        <span
          aria-live="polite"
          className="px-1.5 sm:px-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap tabular-nums"
        >
          Halaman {page} / {totalPages}
        </span>

        <Button
          type="button"
          variant="outline"
          size="sm"
          rounded="lg"
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange?.(Math.min(totalPages, page + 1))}
          rightIcon={<ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />}
          className="h-9 px-2.5 sm:px-3 text-slate-700 hover:translate-y-0 focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          Berikutnya
        </Button>
      </div>
    </nav>
  );
}

export default TablePagination;
