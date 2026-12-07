"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Lock,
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

function MarkerPopover({
  icon: IconComp,
  iconClass,
  ariaLabel,
  openUpward = false,
  children,
}) {
  const posClass = openUpward
    ? "bottom-full right-0 mb-2"
    : "top-full right-0 mt-1.5";
  return (
    <span className="group/marker relative inline-flex">
      <button
        type="button"
        onClick={(e) => e.stopPropagation()}
        aria-label={ariaLabel}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent transition hover:border-slate-300 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 cursor-pointer ${iconClass}`}
      >
        <IconComp aria-hidden="true" className="h-4 w-4" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute z-30 w-64 whitespace-normal break-word rounded-xl border border-slate-700 bg-slate-900 p-3 text-left text-[11px] leading-relaxed font-normal text-white opacity-0 shadow-xl transition duration-150 group-hover/marker:visible group-hover/marker:opacity-100 group-focus-within/marker:visible group-focus-within/marker:opacity-100 ${posClass}`}
      >
        {children}
      </span>
    </span>
  );
}

export default function EoApplicationsTable({
  items = [],
  loading = false,
  error = "",
  onRetry,
  sortBy = "submittedAt",
  sortDir = "asc",
  onSort,
  hasActiveFilters = false,
  activeStatusTab = "MENUNGGU_TINJAUAN",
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
      tableClassName="min-w-170 lg:min-w-225"
    >
      <DataTableHead>
        <tr>
          <DataTableTh stickyLeft className="px-4">
            Organisasi
          </DataTableTh>
          <DataTableTh>PIC</DataTableTh>
          <DataTableSortableTh
            label="Diajukan"
            columnKey="submittedAt"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={onSort}
            align="right"
          />
          <DataTableSortableTh
            label="Dokumen"
            columnKey="documents"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={onSort}
            align="center"
          />
          <DataTableSortableTh
            label="Status"
            columnKey="status"
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={onSort}
            align="left"
          />
          <DataTableTh className="hidden lg:table-cell">
            Ditinjau oleh
          </DataTableTh>
          <DataTableTh align="center" className="hidden px-3 lg:table-cell">
            Penanda
          </DataTableTh>
          <DataTableTh align="right" className="px-4">
            Aksi
          </DataTableTh>
        </tr>
      </DataTableHead>

      <DataTableBody>
        {/* KEADAAN MEMUAT: Baris skeleton jumlah tetap */}
        {loading &&
          Array.from({ length: EO_SKELETON_ROW_COUNT }).map((_, idx) => (
            <DataTableRow key={`sk-${idx}`} aria-hidden="true">
              <DataTableCell stickyLeft className="px-4 py-3.5">
                <Skeleton className="h-4 w-40 rounded-md" />
                <Skeleton className="mt-1.5 h-3 w-28 rounded-md" />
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
              <DataTableCell className="hidden py-3.5 text-center lg:table-cell">
                <Skeleton className="mx-auto h-5 w-10 rounded-md" />
              </DataTableCell>
              <DataTableCell className="px-4 py-3.5 text-right">
                <Skeleton className="ml-auto h-8 w-20 rounded-lg" />
              </DataTableCell>
            </DataTableRow>
          ))}

        {/* KEADAAN GALAT: Di dalam area tabel tanpa menghapus filter */}
        {!loading && error && (
          <tr>
            <td colSpan={8} className="px-6 py-14 text-center">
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
                <p className="text-xs leading-relaxed text-slate-600">
                  {error}
                </p>
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                    onClick={onRetry}
                    leftIcon={<RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />}
                    className="focus-visible:ring-2 focus-visible:ring-brand-600"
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
            <td colSpan={8} className="px-6 py-14 text-center">
              <div className="mx-auto flex max-w-md flex-col items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <Inbox aria-hidden="true" className="h-5 w-5" />
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {activeStatusTab === "MENUNGGU_TINJAUAN" && !hasActiveFilters
                    ? "Tidak ada pengajuan yang menunggu tinjauan."
                    : "Tidak ada pengajuan yang cocok dengan filter saat ini."}
                </p>
                <p className="text-xs text-slate-600">
                  {hasActiveFilters
                    ? "Coba ubah kata kunci pencarian atau hapus filter yang sedang aktif."
                    : "Pengajuan baru dari calon penyelenggara akan otomatis tampil di antrean ini."}
                </p>
                {hasActiveFilters && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      rounded="xl"
                      onClick={onClearFilters}
                      className="focus-visible:ring-2 focus-visible:ring-brand-600"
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
          items.map((item, rowIdx) => {
            const detailHref = buildDetailHref(item.id);
            const openMarkerUpward =
              items.length > 2 && rowIdx >= items.length - 2;
            const jenisLabel = EO_JENIS_LABELS[item.jenis] || item.jenis;
            const subtitleText = `${jenisLabel} · ${item.city}`;
            const docsComplete =
              item.uploadedDocsCount >= item.requiredDocsCount &&
              item.requiredDocsCount > 0;
            const statusMeta =
              EO_APPLICATION_STATUS_META[item.status] ||
              EO_APPLICATION_STATUS_META.MENUNGGU_TINJAUAN;
            const isLockedByOther = Boolean(item.activeLock);
            const reviewerText =
              item.reviewedBy || item.activeLock?.adminName || "—";

            const handleRowClick = () => {
              if (isLockedByOther) return;
              router.push(detailHref);
            };

            return (
              <DataTableRow
                key={item.id}
                interactive={!isLockedByOther}
                muted={isLockedByOther}
                onClick={handleRowClick}
              >
                {/* 1. Organisasi (menempel di kiri pada layar sempit) */}
                <DataTableCell
                  stickyLeft
                  mutedRow={isLockedByOther}
                  className="max-w-40 px-3 sm:max-w-56 sm:px-4"
                >
                  <Link
                    href={detailHref}
                    onClick={(e) => e.stopPropagation()}
                    title={item.organizationName}
                    className="block truncate rounded font-bold text-slate-900 transition group-hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
                  >
                    {item.organizationName}
                  </Link>
                  <p
                    title={subtitleText}
                    className="mt-0.5 truncate text-[11px] text-slate-600"
                  >
                    {subtitleText}
                  </p>
                </DataTableCell>

                {/* 2. PIC (nama saja) */}
                <DataTableCell className="max-w-40">
                  <span
                    title={item.picName}
                    className="block truncate font-medium text-slate-800"
                  >
                    {item.picName}
                  </span>
                </DataTableCell>

                {/* 3. Diajukan */}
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

                {/* 4. Dokumen (ikon semantik + angka, kuning bila kurang, hijau bila lengkap) */}
                <DataTableCell className="whitespace-nowrap text-center tabular-nums">
                  <span
                    title={
                      docsComplete
                        ? `Lengkap (${item.uploadedDocsCount} dari ${item.requiredDocsCount} dokumen wajib terunggah)`
                        : `Belum lengkap (${item.uploadedDocsCount} dari ${item.requiredDocsCount} dokumen wajib terunggah)`
                    }
                    className={`relative inline-flex items-center justify-center gap-1 font-bold ${
                      docsComplete ? "text-emerald-800" : "text-amber-800"
                    }`}
                  >
                    {docsComplete ? (
                      <CheckCircle2
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0"
                      />
                    ) : (
                      <AlertCircle
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0"
                      />
                    )}
                    <span>
                      {item.uploadedDocsCount}/{item.requiredDocsCount}
                    </span>
                    <span className="sr-only">
                      {docsComplete ? "dokumen lengkap" : "dokumen belum lengkap"}
                    </span>
                  </span>
                </DataTableCell>

                {/* 5. Status (satu-satunya lencana berwarna menonjol di baris + ikon semantik) */}
                <DataTableCell className="whitespace-nowrap">
                  <StatusBadge
                    label={statusMeta.label}
                    tone={statusMeta.tone}
                    tooltip={statusMeta.tooltip}
                  />
                </DataTableCell>

                {/* 6. Ditinjau oleh (disembunyikan di bawah lebar desktop) */}
                <DataTableCell className="hidden max-w-36 lg:table-cell">
                  <span
                    title={reviewerText !== "—" ? reviewerText : undefined}
                    className={`block truncate ${
                      reviewerText === "—"
                        ? "text-slate-600"
                        : "font-medium text-slate-700"
                    }`}
                  >
                    {reviewerText}
                  </span>
                </DataTableCell>

                {/* 7. Penanda (disembunyikan di bawah lebar desktop) */}
                <DataTableCell className="hidden px-3 text-center lg:table-cell">
                  {item.duplicateWarning || item.adminNote ? (
                    <div className="inline-flex items-center justify-center gap-0.5">
                      {item.duplicateWarning && (
                        <MarkerPopover
                          icon={AlertTriangle}
                          iconClass="text-amber-700 hover:text-amber-900"
                          ariaLabel={`Peringatan duplikat: ${item.duplicateWarning}`}
                          openUpward={openMarkerUpward}
                        >
                          <span className="block font-bold text-amber-300">
                            Peringatan Kemungkinan Duplikat
                          </span>
                          <span className="mt-1 block text-slate-100">
                            {item.duplicateWarning}
                          </span>
                        </MarkerPopover>
                      )}

                      {item.adminNote && (
                        <MarkerPopover
                          icon={MessageSquareText}
                          iconClass="text-slate-600 hover:text-slate-900"
                          ariaLabel={`Catatan admin oleh ${item.adminNote.author}`}
                          openUpward={openMarkerUpward}
                        >
                          <span className="block text-slate-100">
                            &ldquo;{item.adminNote.text}&rdquo;
                          </span>
                          <span className="mt-1.5 block border-t border-slate-700 pt-1 text-[10px] text-slate-300">
                            {item.adminNote.author} · {item.adminNote.date}
                          </span>
                        </MarkerPopover>
                      )}
                    </div>
                  ) : (
                    <span className="text-slate-600">—</span>
                  )}
                </DataTableCell>

                {/* 8. Aksi (hanya "Tinjau", atau nonaktif "Sedang ditinjau" bila dikunci admin lain) */}
                <DataTableCell
                  onClick={(e) => e.stopPropagation()}
                  className="whitespace-nowrap px-4 text-right"
                >
                  {isLockedByOther ? (
                    <div className="inline-flex flex-col items-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        rounded="lg"
                        disabled
                        leftIcon={<Lock aria-hidden="true" className="h-3 w-3" />}
                        title={`Sedang ditinjau oleh ${item.activeLock.adminName} (${item.activeLock.sinceLabel})`}
                        className="h-8 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        Sedang ditinjau
                      </Button>
                      <span className="mt-0.5 text-[11px] text-slate-600">
                        {item.activeLock.adminName} ·{" "}
                        {item.activeLock.sinceLabel}
                      </span>
                    </div>
                  ) : (
                    <Button
                      href={detailHref}
                      variant="outline"
                      size="sm"
                      rounded="lg"
                      className="h-8 px-3 py-1 text-xs font-bold text-slate-800 hover:translate-y-0 focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
                    >
                      Tinjau
                    </Button>
                  )}
                </DataTableCell>
              </DataTableRow>
            );
          })}
      </DataTableBody>
    </DataTable>
  );
}
