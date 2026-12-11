"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  MessageSquareText,
  RotateCcw,
} from "lucide-react";
import Button from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableRow,
  DataTableSortableTh,
  DataTableTh,
  StatusBadge,
} from "@/components/table";
import {
  EO_APPLICATION_STATUS_META,
  EO_JENIS_LABELS,
  EO_REVIEW_TARGET_BUSINESS_DAYS,
  EO_SKELETON_ROW_COUNT,
} from "@/constants/eo-applications";

export default function EoApplicationsTable({
  items = [],
  loading = false,
  error = "",
  onRetry,
  sortBy = "submittedAt",
  sortDir = "desc",
  onSort,
  hasActiveFilters = false,
  activeStatusTab = "MENUNGGU",
  onClearFilters,
  currentQueryString = "",
}) {
  const router = useRouter();

  const buildDetailHref = (id) => {
    const base = `/dashboard-admin/eo/pendaftaran/${encodeURIComponent(id)}`;
    return currentQueryString
      ? `${base}?returnQuery=${encodeURIComponent(currentQueryString)}`
      : base;
  };

  return (
    <DataTable
      caption="Daftar pengajuan Event Organizer (EO) di Dashboard Super Admin"
      tableClassName="min-w-170 lg:min-w-210"
    >
      <DataTableHead>
        <tr>
          <DataTableTh stickyLeft className="px-4">
            Penyelenggara
          </DataTableTh>
          <DataTableTh>PIC &amp; Email</DataTableTh>
          <DataTableSortableTh
            label="Diajukan"
            columnKey="submittedAt"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={onSort}
            align="right"
          />
          <DataTableTh align="center">Dokumen</DataTableTh>
          <DataTableSortableTh
            label="Status"
            columnKey="status"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={onSort}
            align="left"
          />
          <DataTableTh className="hidden lg:table-cell">
            Diverifikasi oleh
          </DataTableTh>
          <DataTableTh align="right" className="px-4">
            Aksi
          </DataTableTh>
        </tr>
      </DataTableHead>

      <DataTableBody>
        {/* KEADAAN MEMUAT */}
        {loading &&
          Array.from({ length: EO_SKELETON_ROW_COUNT }).map((_, idx) => (
            <DataTableRow key={`sk-${idx}`} aria-hidden="true">
              <DataTableCell stickyLeft className="px-4 py-3.5">
                <Skeleton className="h-4 w-44 rounded-md" />
                <Skeleton className="mt-1.5 h-3 w-36 rounded-md" />
              </DataTableCell>
              <DataTableCell className="py-3.5">
                <Skeleton className="h-4 w-28 rounded-md" />
              </DataTableCell>
              <DataTableCell className="py-3.5 text-right">
                <Skeleton className="ml-auto h-4 w-20 rounded-md" />
                <Skeleton className="mt-1.5 ml-auto h-3 w-16 rounded-md" />
              </DataTableCell>
              <DataTableCell className="py-3.5 text-center">
                <Skeleton className="mx-auto h-4 w-12 rounded-md" />
              </DataTableCell>
              <DataTableCell className="py-3.5">
                <Skeleton className="h-6 w-32 rounded-full" />
              </DataTableCell>
              <DataTableCell className="hidden py-3.5 lg:table-cell">
                <Skeleton className="h-4 w-24 rounded-md" />
              </DataTableCell>
              <DataTableCell className="px-4 py-3.5 text-right">
                <Skeleton className="ml-auto h-8 w-20 rounded-lg" />
              </DataTableCell>
            </DataTableRow>
          ))}

        {/* KEADAAN GALAT */}
        {!loading && error && (
          <tr>
            <td colSpan={7} className="px-6 py-14 text-center">
              <div
                role="alert"
                className="mx-auto flex max-w-md flex-col items-center gap-2.5"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-rose-700">
                  <AlertCircle aria-hidden="true" className="h-5 w-5" />
                </span>
                <p className="text-sm font-bold text-slate-900">
                  Gagal memuat data pengajuan EO
                </p>
                <p className="text-xs leading-relaxed text-slate-600">{error}</p>
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                    onClick={onRetry}
                    leftIcon={<RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />}
                  >
                    Coba lagi
                  </Button>
                </div>
              </div>
            </td>
          </tr>
        )}

        {/* KEADAAN KOSONG */}
        {!loading && !error && items.length === 0 && (
          <tr>
            <td colSpan={7} className="px-6 py-14 text-center">
              <div className="mx-auto flex max-w-md flex-col items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <Inbox aria-hidden="true" className="h-5 w-5" />
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {activeStatusTab === "MENUNGGU" && !hasActiveFilters
                    ? "Belum ada pengajuan EO yang menunggu tinjauan."
                    : "Tidak ada pengajuan yang cocok dengan filter saat ini."}
                </p>
                <p className="text-xs text-slate-600">
                  {hasActiveFilters
                    ? "Coba ubah kata kunci pencarian atau hapus filter yang sedang aktif."
                    : "Pengajuan baru dari halaman pendaftaran EO akan otomatis muncul di sini."}
                </p>
                {hasActiveFilters && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      rounded="xl"
                      onClick={onClearFilters}
                    >
                      Hapus filter
                    </Button>
                  </div>
                )}
              </div>
            </td>
          </tr>
        )}

        {/* BARIS DATA */}
        {!loading &&
          !error &&
          items.map((item) => {
            const detailHref = buildDetailHref(item.id);
            const statusMeta =
              EO_APPLICATION_STATUS_META[item.status] ||
              EO_APPLICATION_STATUS_META.MENUNGGU;
            const reviewerText = item.reviewedBy || "—";

            const jenisLabel = EO_JENIS_LABELS[item.jenis] || item.jenis;
            const subtitle = [jenisLabel, item.city].filter(Boolean).join(" · ");

            return (
              <DataTableRow
                key={item.id}
                interactive
                onClick={() => router.push(detailHref)}
              >
                <DataTableCell
                  stickyLeft
                  className="max-w-52 px-3 sm:max-w-72 sm:px-4"
                >
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={detailHref}
                      onClick={(e) => e.stopPropagation()}
                      title={item.organizationName}
                      className="block truncate rounded font-bold text-slate-900 transition group-hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                    >
                      {item.organizationName}
                    </Link>
                    {item.catatan && (
                      <span
                        title={`Catatan: ${item.catatan}`}
                        className="shrink-0 text-slate-400"
                      >
                        <MessageSquareText className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                  <p
                    title={subtitle || item.email}
                    className="mt-0.5 truncate text-[11px] text-slate-600"
                  >
                    {subtitle || item.email}
                  </p>
                </DataTableCell>

                <DataTableCell className="max-w-52">
                  <p className="truncate font-medium text-slate-800">
                    {item.picName || "—"}
                  </p>
                  <p
                    title={item.email}
                    className="mt-0.5 truncate text-[11px] text-slate-600"
                  >
                    {item.email}
                  </p>
                </DataTableCell>

                <DataTableCell className="whitespace-nowrap text-right tabular-nums">
                  <span
                    title={
                      item.isOverdue
                        ? `Melewati target waktu tinjauan (${EO_REVIEW_TARGET_BUSINESS_DAYS} hari kerja)`
                        : `Diajukan ${item.submittedDateLabel}`
                    }
                    className={
                      item.isOverdue
                        ? "font-bold text-rose-700"
                        : "font-medium text-slate-900"
                    }
                  >
                    {item.submittedDateLabel}
                  </span>
                  <p
                    className={`mt-0.5 text-[11px] ${
                      item.isOverdue
                        ? "font-semibold text-rose-700"
                        : "text-slate-600"
                    }`}
                  >
                    {item.submittedRelativeLabel}
                  </p>
                </DataTableCell>

                <DataTableCell className="whitespace-nowrap text-center tabular-nums">
                  <span
                    title="KTP, NPWP, dan Dokumen Legalitas (PDF) terunggah"
                    className="inline-flex items-center justify-center gap-1 font-bold text-emerald-800"
                  >
                    <CheckCircle2
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0"
                    />
                    <span>
                      {item.uploadedDocsCount}/{item.requiredDocsCount}
                    </span>
                  </span>
                </DataTableCell>

                <DataTableCell className="whitespace-nowrap">
                  <StatusBadge
                    label={statusMeta.label}
                    tone={statusMeta.tone}
                    tooltip={statusMeta.tooltip}
                  />
                </DataTableCell>

                <DataTableCell className="hidden max-w-40 lg:table-cell">
                  <span
                    title={reviewerText !== "—" ? reviewerText : undefined}
                    className={`block truncate ${
                      reviewerText === "—"
                        ? "text-slate-500"
                        : "font-medium text-slate-700"
                    }`}
                  >
                    {reviewerText}
                  </span>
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
                    className="h-8 px-3 py-1 text-xs font-bold text-slate-800 hover:translate-y-0"
                  >
                    Tinjau
                  </Button>
                </DataTableCell>
              </DataTableRow>
            );
          })}
      </DataTableBody>
    </DataTable>
  );
}
