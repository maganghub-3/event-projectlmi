"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RefreshCw, Search, X } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { TablePagination } from "@/components/table";
import {
  EO_APPLICATION_STATUS,
  EO_APPLICATION_STATUS_META,
  EO_APPLICATION_STATUS_TABS,
  EO_DEFAULT_PAGE_SIZE,
  EO_PAGE_SIZE_OPTIONS,
  EO_SKELETON_ROW_COUNT,
} from "@/constants/eo-applications";
import { getEoApplications } from "@/features/organizers/api";
import EoApplicationsTable from "./eo-applications-table";

const VALID_STATUS_IDS = new Set(EO_APPLICATION_STATUS_TABS.map((t) => t.id));
const VALID_SORT_KEYS = new Set(["submittedAt", "status"]);
const VALID_PAGE_SIZES = new Set(EO_PAGE_SIZE_OPTIONS);

export function EoApplicationsPageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">Memuat daftar pengajuan EO...</span>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-36 rounded-xl" />
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-xl" />
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
        <div className="divide-y divide-slate-100 p-4 space-y-3">
          {Array.from({ length: EO_SKELETON_ROW_COUNT }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function EoApplicationsView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawStatus = searchParams.get("status") || "";
  const normalizedRawStatus =
    rawStatus === "MENUNGGU_TINJAUAN" ? EO_APPLICATION_STATUS.MENUNGGU : rawStatus;
  const activeStatus = VALID_STATUS_IDS.has(normalizedRawStatus)
    ? normalizedRawStatus
    : EO_APPLICATION_STATUS.MENUNGGU;

  const urlQuery = searchParams.get("q") || "";
  const dateFrom = searchParams.get("dari") || "";
  const dateTo = searchParams.get("sampai") || "";

  const rawSortBy = searchParams.get("urut") || "";
  const sortBy = VALID_SORT_KEYS.has(rawSortBy) ? rawSortBy : "submittedAt";
  const sortDir = searchParams.get("arah") === "asc" ? "asc" : "desc";

  const rawPage = Number(searchParams.get("hal") || "1");
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const rawPageSize = Number(searchParams.get("perHal") || EO_DEFAULT_PAGE_SIZE);
  const pageSize = VALID_PAGE_SIZES.has(rawPageSize)
    ? rawPageSize
    : EO_DEFAULT_PAGE_SIZE;

  const [searchInput, setSearchInput] = useState(urlQuery);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryTick, setRetryTick] = useState(0);
  const [result, setResult] = useState({
    items: [],
    total: 0,
    page: 1,
    pageSize: EO_DEFAULT_PAGE_SIZE,
    totalPages: 1,
    statusCounts: {
      MENUNGGU: 0,
      DISETUJUI: 0,
      DITOLAK: 0,
      SEMUA: 0,
    },
  });

  const updateUrlParams = useCallback(
    (updates, { resetPage = true } = {}) => {
      const params = new URLSearchParams(searchParams.toString());

      for (const [key, value] of Object.entries(updates)) {
        const isDefault =
          value === null ||
          value === undefined ||
          value === "" ||
          (key === "status" && value === EO_APPLICATION_STATUS.MENUNGGU) ||
          (key === "urut" && value === "submittedAt") ||
          (key === "arah" && value === "desc") ||
          (key === "hal" && Number(value) === 1) ||
          (key === "perHal" && Number(value) === EO_DEFAULT_PAGE_SIZE);

        if (isDefault) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      }

      if (resetPage && !("hal" in updates)) {
        params.delete("hal");
      }

      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  useEffect(() => {
    const onPopState = () => {
      const currentQ =
        new URLSearchParams(window.location.search).get("q") || "";
      setSearchInput(currentQ);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const trimmedInput = searchInput.trim();
    if (trimmedInput === urlQuery.trim()) return undefined;

    const timer = setTimeout(() => {
      updateUrlParams({ q: trimmedInput }, { resetPage: true });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, updateUrlParams, urlQuery]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await getEoApplications({
          status: activeStatus,
          q: urlQuery,
          dateFrom,
          dateTo,
          sortBy,
          sortDir,
          page,
          pageSize,
        });
        if (!active) return;
        setResult(response);
      } catch (err) {
        if (!active) return;
        setError(
          err?.message ||
            "Terjadi kendala saat memuat data pengajuan EO. Silakan coba lagi."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [activeStatus, urlQuery, dateFrom, dateTo, sortBy, sortDir, page, pageSize, retryTick]);

  const hasActiveFilters = Boolean(urlQuery.trim() || dateFrom || dateTo);

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      const nextDir = sortDir === "asc" ? "desc" : "asc";
      updateUrlParams({ urut: columnKey, arah: nextDir }, { resetPage: false });
    } else {
      updateUrlParams({ urut: columnKey, arah: "desc" }, { resetPage: false });
    }
  };

  const handleClearFilters = () => {
    setSearchInput("");
    updateUrlParams({ q: "", dari: "", sampai: "" }, { resetPage: true });
  };

  const handleRetry = () => setRetryTick((prev) => prev + 1);
  const currentQueryString = searchParams.toString();

  return (
    <section
      aria-label="Daftar Pengajuan EO"
      className="min-w-0 w-full max-w-full space-y-4"
    >
      {/* 1. TAB STATUS ANTREAN */}
      <div
        role="tablist"
        aria-label="Filter status pengajuan EO"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200/90 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible"
      >
        {EO_APPLICATION_STATUS_TABS.map((tab) => {
          const isSelected = activeStatus === tab.id;
          const count = result.statusCounts[tab.id] ?? 0;
          const tabTooltip =
            tab.id !== "SEMUA"
              ? EO_APPLICATION_STATUS_META[tab.id]?.tooltip
              : "Seluruh pengajuan EO pada semua status.";

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              title={tabTooltip}
              onClick={() =>
                updateUrlParams({ status: tab.id }, { resetPage: true })
              }
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 cursor-pointer ${
                isSelected
                  ? "bg-brand-700 text-white shadow-2xs"
                  : "bg-white text-slate-700 border border-slate-200/90 hover:bg-slate-50 hover:text-slate-950"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2. PANEL PENCARIAN & FILTER */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-6">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama penyelenggara atau email..."
              aria-label="Cari nama penyelenggara atau email"
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-8 text-base sm:text-xs font-medium text-slate-900 placeholder:text-slate-500 outline-none transition focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/25"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateUrlParams({ q: "" }, { resetPage: true });
                }}
                aria-label="Bersihkan kata kunci pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-3">
            <DatePicker
              name="dariTanggal"
              value={dateFrom}
              max={dateTo || undefined}
              placeholder="Dari tanggal"
              onChange={(val) =>
                updateUrlParams({ dari: val }, { resetPage: true })
              }
            />
          </div>

          <div className="lg:col-span-3">
            <DatePicker
              name="sampaiTanggal"
              value={dateTo}
              min={dateFrom || undefined}
              placeholder="Sampai tanggal"
              onChange={(val) =>
                updateUrlParams({ sampai: val }, { resetPage: true })
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
          <p className="font-semibold text-slate-700 tabular-nums" aria-live="polite">
            {loading ? (
              <span className="text-slate-600">Memuat pengajuan dari server...</span>
            ) : (
              <span>{result.total} pengajuan</span>
            )}
          </p>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Hapus filter</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRetry}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. TABEL PENGAJUAN EO */}
      <EoApplicationsTable
        items={result.items}
        loading={loading}
        error={error}
        onRetry={handleRetry}
        sortBy={sortBy}
        sortDir={sortDir}
        onSort={handleSort}
        hasActiveFilters={hasActiveFilters}
        activeStatusTab={activeStatus}
        onClearFilters={handleClearFilters}
        currentQueryString={currentQueryString}
      />

      {/* 4. PAGINATION */}
      {!error && (result.total > 0 || loading) && (
        <TablePagination
          page={result.page}
          totalPages={result.totalPages}
          pageSize={pageSize}
          total={result.total}
          pageSizeOptions={EO_PAGE_SIZE_OPTIONS}
          loading={loading}
          selectName="pageSizeEo"
          onPageChange={(nextPage) =>
            updateUrlParams({ hal: nextPage }, { resetPage: false })
          }
          onPageSizeChange={(nextSize) =>
            updateUrlParams({ perHal: nextSize }, { resetPage: true })
          }
        />
      )}
    </section>
  );
}
