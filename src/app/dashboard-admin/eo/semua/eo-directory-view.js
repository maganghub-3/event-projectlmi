"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Inbox, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableRow,
  DataTableTh,
  StatusBadge,
  TablePagination,
} from "@/components/table";
import {
  EO_DEFAULT_PAGE_SIZE,
  EO_PAGE_SIZE_OPTIONS,
  EO_SKELETON_ROW_COUNT,
} from "@/constants/eo-applications";
import {
  formatIndonesianDateShort,
  getPenyelenggaraList,
} from "@/features/organizers/api";

const STATUS_META = {
  AKTIF: { label: "Aktif", tone: "success" },
  NONAKTIF: { label: "Nonaktif", tone: "danger" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "ALL", label: "Semua status" },
  { value: "AKTIF", label: "Aktif" },
  { value: "NONAKTIF", label: "Nonaktif" },
];

export default function EoDirectoryView() {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(EO_DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryTick, setRetryTick] = useState(0);
  const [result, setResult] = useState({
    items: [],
    meta: { page: 1, limit: EO_DEFAULT_PAGE_SIZE, total: 0, totalPages: 1 },
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await getPenyelenggaraList({
          q: searchQuery,
          status: statusFilter,
          page,
          limit: pageSize,
        });
        if (!active) return;
        setResult(res);
      } catch (err) {
        if (!active) return;
        setError(err?.message || "Gagal memuat daftar penyelenggara.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [searchQuery, statusFilter, page, pageSize, retryTick]);

  const hasActiveFilters = Boolean(searchQuery || statusFilter !== "ALL");
  const total = Number(result.meta?.total ?? result.items.length);
  const totalPages = Math.max(1, Number(result.meta?.totalPages ?? 1));

  const handleClearFilters = () => {
    setSearchInput("");
    setSearchQuery("");
    setStatusFilter("ALL");
    setPage(1);
  };

  return (
    <section aria-label="Direktori Semua Penyelenggara" className="space-y-4">
      {/* Panel Pencarian & Filter */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-8">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama penyelenggara atau email kontak..."
              aria-label="Cari penyelenggara"
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-8 text-xs font-medium text-slate-900 placeholder:text-slate-500 outline-none focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/25"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Bersihkan pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-4">
            <FormSelect
              name="dirStatusFilter"
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              options={STATUS_FILTER_OPTIONS}
              aria-label="Filter status penyelenggara"
              triggerClassName="h-10 rounded-xl border-slate-300 text-xs text-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
          <p className="font-semibold text-slate-700 tabular-nums">
            {loading ? "Memuat penyelenggara..." : `${total} penyelenggara`}
          </p>
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-brand-700 hover:bg-brand-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Hapus filter</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRetryTick((v) => v + 1)}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabel Direktori Penyelenggara */}
      <DataTable
        caption="Daftar seluruh penyelenggara (EO) terdaftar di platform LMI Event"
        tableClassName="min-w-170"
      >
        <DataTableHead>
          <tr>
            <DataTableTh stickyLeft className="px-4">
              Penyelenggara
            </DataTableTh>
            <DataTableTh>Akun Admin EO</DataTableTh>
            <DataTableTh align="center">Event</DataTableTh>
            <DataTableTh>Terdaftar</DataTableTh>
            <DataTableTh>Status</DataTableTh>
            <DataTableTh align="right" className="px-4">
              Aksi
            </DataTableTh>
          </tr>
        </DataTableHead>

        <DataTableBody>
          {loading &&
            Array.from({ length: EO_SKELETON_ROW_COUNT }).map((_, idx) => (
              <DataTableRow key={`sk-${idx}`} aria-hidden="true">
                <DataTableCell stickyLeft className="px-4 py-3.5">
                  <Skeleton className="h-4 w-44 rounded-md" />
                  <Skeleton className="mt-1.5 h-3 w-36 rounded-md" />
                </DataTableCell>
                <DataTableCell className="py-3.5">
                  <Skeleton className="h-4 w-36 rounded-md" />
                </DataTableCell>
                <DataTableCell className="py-3.5 text-center">
                  <Skeleton className="mx-auto h-4 w-8 rounded-md" />
                </DataTableCell>
                <DataTableCell className="py-3.5">
                  <Skeleton className="h-4 w-24 rounded-md" />
                </DataTableCell>
                <DataTableCell className="py-3.5">
                  <Skeleton className="h-6 w-20 rounded-full" />
                </DataTableCell>
                <DataTableCell className="px-4 py-3.5 text-right">
                  <Skeleton className="ml-auto h-8 w-16 rounded-lg" />
                </DataTableCell>
              </DataTableRow>
            ))}

          {!loading && error && (
            <tr>
              <td colSpan={6} className="px-6 py-14 text-center">
                <div className="mx-auto flex max-w-md flex-col items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-rose-700">
                    <AlertCircle className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    Gagal memuat direktori penyelenggara
                  </p>
                  <p className="text-xs text-slate-600">{error}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                    onClick={() => setRetryTick((v) => v + 1)}
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  >
                    Coba lagi
                  </Button>
                </div>
              </td>
            </tr>
          )}

          {!loading && !error && result.items.length === 0 && (
            <tr>
              <td colSpan={6} className="px-6 py-14 text-center">
                <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                    <Inbox className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    {hasActiveFilters
                      ? "Tidak ada penyelenggara yang sesuai dengan filter."
                      : "Belum ada penyelenggara yang aktif di database."}
                  </p>
                  <p className="text-xs text-slate-600">
                    {hasActiveFilters
                      ? "Coba ubah kata kunci pencarian atau hapus filter."
                      : "Penyelenggara akan muncul otomatis setelah pengajuan EO disetujui Super Admin."}
                  </p>
                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      rounded="xl"
                      onClick={handleClearFilters}
                    >
                      Hapus filter
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          )}

          {!loading &&
            !error &&
            result.items.map((eo) => {
              const detailHref = `/dashboard-admin/eo/semua/${encodeURIComponent(eo.id)}`;
              const statusMeta = STATUS_META[eo.status] || STATUS_META.AKTIF;
              const eventCount = eo._count?.event ?? 0;

              return (
                <DataTableRow
                  key={eo.id}
                  interactive
                  onClick={() => router.push(detailHref)}
                >
                  <DataTableCell stickyLeft className="max-w-60 px-4">
                    <Link
                      href={detailHref}
                      onClick={(e) => e.stopPropagation()}
                      title={eo.nama}
                      className="block truncate rounded font-bold text-slate-900 transition group-hover:text-brand-700 hover:underline"
                    >
                      {eo.nama}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-slate-600">
                      {eo.emailKontak || eo.pengguna?.email || "—"}
                    </p>
                  </DataTableCell>
                  <DataTableCell className="max-w-52">
                    <p className="truncate font-medium text-slate-800">
                      {eo.pengguna?.nama || "—"}
                    </p>
                    {eo.pengguna?.email && (
                      <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                        {eo.pengguna.email}
                      </p>
                    )}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap text-center font-bold text-slate-800 tabular-nums">
                    {eventCount}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap text-xs text-slate-600">
                    {formatIndonesianDateShort(eo.dibuatPada)}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap">
                    <StatusBadge
                      label={statusMeta.label}
                      tone={statusMeta.tone}
                    />
                  </DataTableCell>
                  <DataTableCell
                    onClick={(e) => e.stopPropagation()}
                    className="whitespace-nowrap px-4 text-right"
                  >
                    <Button
                      href={detailHref}
                      variant="outline"
                      size="sm"
                      rounded="lg"
                      className="h-8 px-3 py-1 text-xs font-bold hover:translate-y-0"
                    >
                      Detail
                    </Button>
                  </DataTableCell>
                </DataTableRow>
              );
            })}
        </DataTableBody>
      </DataTable>

      {!error && total > 0 && (
        <TablePagination
          page={page}
          totalPages={totalPages}
          pageSize={pageSize}
          total={total}
          pageSizeOptions={EO_PAGE_SIZE_OPTIONS}
          loading={loading}
          selectName="dirPageSize"
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      )}
    </section>
  );
}
