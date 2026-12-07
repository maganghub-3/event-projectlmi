"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Inbox, Search, X } from "lucide-react";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableRow,
  DataTableSortableTh,
  DataTableTh,
  StatusBadge,
  TablePagination,
} from "@/components/table";
import {
  EO_DEFAULT_PAGE_SIZE,
  EO_JENIS_FILTER_OPTIONS,
  EO_JENIS_LABELS,
  EO_PAGE_SIZE_OPTIONS,
} from "@/constants/eo-applications";
import {
  formatRupiah,
  useAdminStore,
} from "@/data/admin-dashboard-store";

const VERIF_META = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success", order: 1 },
  MENUNGGU: { label: "Menunggu verifikasi", tone: "warning", order: 2 },
  BELUM: { label: "Belum diajukan", tone: "neutral", order: 3 },
  DITANGGUHKAN: { label: "Ditangguhkan", tone: "danger", order: 4 },
};

const BANK_META = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu", tone: "warning" },
  BELUM_DIVERIFIKASI: { label: "Belum verifikasi", tone: "neutral" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "ALL", label: "Semua status" },
  { value: "TERVERIFIKASI", label: "Terverifikasi" },
  { value: "MENUNGGU", label: "Menunggu verifikasi" },
  { value: "BELUM", label: "Belum diajukan" },
  { value: "DITANGGUHKAN", label: "Ditangguhkan" },
];

export default function EoDirectoryView() {
  const router = useRouter();
  const { data } = useAdminStore();

  const [search, setSearch] = useState("");
  const [jenisFilter, setJenisFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("revenue");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(EO_DEFAULT_PAGE_SIZE);

  const organizers = data.organizers || [];
  const q = search.trim().toLowerCase();

  const filtered = organizers.filter((eo) => {
    if (q) {
      const match =
        eo.name.toLowerCase().includes(q) ||
        eo.picName.toLowerCase().includes(q) ||
        eo.city.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (jenisFilter !== "ALL" && eo.jenis !== jenisFilter) return false;
    if (statusFilter !== "ALL" && eo.statusVerifikasi !== statusFilter) {
      return false;
    }
    return true;
  });

  const dir = sortDir === "desc" ? -1 : 1;
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "events") {
      return ((a.eventsCount || 0) - (b.eventsCount || 0)) * dir;
    }
    if (sortBy === "status") {
      const oa = VERIF_META[a.statusVerifikasi]?.order ?? 99;
      const ob = VERIF_META[b.statusVerifikasi]?.order ?? 99;
      return (oa - ob) * dir;
    }
    return ((a.totalRevenue || 0) - (b.totalRevenue || 0)) * dir;
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const hasActiveFilters = Boolean(
    q || jenisFilter !== "ALL" || statusFilter !== "ALL"
  );

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(columnKey);
      setSortDir(columnKey === "status" ? "asc" : "desc");
    }
  };

  const handleClearFilters = () => {
    setSearch("");
    setJenisFilter("ALL");
    setStatusFilter("ALL");
    setPage(1);
  };

  return (
    <section aria-label="Direktori Semua Penyelenggara" className="space-y-4">
      {/* Panel Pencarian & Filter */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-6">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama organisasi, PIC, atau kota..."
              aria-label="Cari penyelenggara"
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-8 text-xs font-medium text-slate-900 placeholder:text-slate-500 outline-none focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/25"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Bersihkan pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-3">
            <FormSelect
              name="dirJenisFilter"
              value={jenisFilter}
              onValueChange={(val) => {
                setJenisFilter(val);
                setPage(1);
              }}
              options={EO_JENIS_FILTER_OPTIONS}
              aria-label="Filter jenis penyelenggara"
              triggerClassName="h-10 rounded-xl border-slate-300 text-xs text-slate-800"
            />
          </div>

          <div className="lg:col-span-3">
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
            {total} penyelenggara
          </p>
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
        </div>
      </div>

      {/* Tabel Direktori Penyelenggara */}
      <DataTable
        caption="Daftar seluruh penyelenggara (EO) terdaftar di platform LMI Event"
        tableClassName="min-w-170 lg:min-w-220"
      >
        <DataTableHead>
          <tr>
            <DataTableTh stickyLeft className="px-4">
              Organisasi
            </DataTableTh>
            <DataTableTh>PIC</DataTableTh>
            <DataTableTh className="hidden lg:table-cell">Rekening</DataTableTh>
            <DataTableSortableTh
              label="Event"
              columnKey="events"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              align="center"
            />
            <DataTableSortableTh
              label="Total Transaksi"
              columnKey="revenue"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              align="right"
            />
            <DataTableSortableTh
              label="Status"
              columnKey="status"
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              align="left"
            />
            <DataTableTh align="right" className="px-4">
              Aksi
            </DataTableTh>
          </tr>
        </DataTableHead>

        <DataTableBody>
          {pageRows.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-6 py-14 text-center">
                <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                    <Inbox className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    Tidak ada penyelenggara yang sesuai dengan filter.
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
          ) : (
            pageRows.map((eo) => {
              const detailHref = `/dashboard-admin/eo/semua/${encodeURIComponent(eo.id)}`;
              const verifMeta =
                VERIF_META[eo.statusVerifikasi] || VERIF_META.BELUM;
              const bankMeta =
                BANK_META[eo.rekening?.status] || BANK_META.BELUM_DIVERIFIKASI;
              const subtitle = `${EO_JENIS_LABELS[eo.jenis] || eo.jenis} · ${eo.city}`;

              return (
                <DataTableRow
                  key={eo.id}
                  interactive
                  onClick={() => router.push(detailHref)}
                >
                  <DataTableCell stickyLeft className="max-w-56 px-4">
                    <Link
                      href={detailHref}
                      onClick={(e) => e.stopPropagation()}
                      title={eo.name}
                      className="block truncate rounded font-bold text-slate-900 transition group-hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                    >
                      {eo.name}
                    </Link>
                    <p title={subtitle} className="mt-0.5 truncate text-[11px] text-slate-600">
                      {subtitle}
                    </p>
                  </DataTableCell>
                  <DataTableCell className="max-w-40">
                    <span title={eo.picName} className="block truncate font-medium text-slate-800">
                      {eo.picName}
                    </span>
                  </DataTableCell>
                  <DataTableCell className="hidden whitespace-nowrap lg:table-cell">
                    <p className="font-semibold text-slate-800">
                      {eo.rekening?.namaBank || "—"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {bankMeta.label}
                    </p>
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap text-center font-bold text-slate-800 tabular-nums">
                    {eo.eventsCount || 0}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap text-right font-bold text-slate-900 tabular-nums">
                    {formatRupiah(eo.totalRevenue)}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap">
                    <StatusBadge
                      label={verifMeta.label}
                      tone={verifMeta.tone}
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
            })
          )}
        </DataTableBody>
      </DataTable>

      {total > 0 && (
        <TablePagination
          page={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          total={total}
          pageSizeOptions={EO_PAGE_SIZE_OPTIONS}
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
