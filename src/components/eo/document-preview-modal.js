"use client";

import { useEffect } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  IdCard,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/button";
import { StatusBadge } from "@/components/table";

const DOC_STATUS_TONE = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu verifikasi", tone: "warning" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  BELUM_DIUNGGAH: { label: "Belum diunggah", tone: "neutral" },
};

/**
 * Modal pratinjau dokumen legalitas EO (KTP, SK Komunitas, NIB, Akta, NPWP).
 * Dapat dipakai ulang oleh Pengajuan EO, Verifikasi Dokumen, dan Detail Penyelenggara.
 */
export default function DocumentPreviewModal({
  open = false,
  document: doc = null,
  organizationName = "",
  picName = "",
  onClose,
  onApprove,
  onReject,
  canReview = false,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !doc) return null;

  const isKtp = /ktp/i.test(doc.label || "");
  const statusInfo =
    DOC_STATUS_TONE[doc.status] || DOC_STATUS_TONE.MENUNGGU_VERIFIKASI;
  const resolvedUrl = doc.fileUrl || doc.dataUrl || "";
  const isImageFile =
    Boolean(resolvedUrl) &&
    (String(doc.mimeType || "").startsWith("image/") ||
      resolvedUrl.startsWith("data:image/") ||
      /\.(png|jpe?g|webp|gif)(\?|$)/i.test(resolvedUrl));
  const isPdfFile =
    Boolean(resolvedUrl) &&
    (String(doc.mimeType || "").includes("pdf") ||
      resolvedUrl.startsWith("data:application/pdf") ||
      /\.pdf(\?|$)/i.test(resolvedUrl));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="doc-preview-title"
                className="text-base font-extrabold text-slate-900"
              >
                {doc.label}
              </h3>
              <StatusBadge label={statusInfo.label} tone={statusInfo.tone} />
            </div>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-600">
              {doc.file || "Belum ada berkas"}
              {doc.sizeLabel ? ` · ${doc.sizeLabel}` : ""}
              {doc.uploadedAtLabel && doc.uploadedAtLabel !== "—"
                ? ` · Diunggah ${doc.uploadedAtLabel}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau dokumen"
            className="rounded-xl p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Area Pratinjau Visual Berkas */}
        <div className="bg-slate-100/80 p-6">
          {resolvedUrl ? (
            <div className="space-y-3">
              {isImageFile ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolvedUrl}
                    alt={`Pratinjau ${doc.label}`}
                    className="mx-auto max-h-[55vh] w-full rounded-xl object-contain"
                  />
                </div>
              ) : isPdfFile ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <iframe
                    src={resolvedUrl}
                    title={`Pratinjau PDF ${doc.label}`}
                    className="h-[55vh] w-full"
                  />
                </div>
              ) : (
                <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
                  <FileText className="mx-auto h-10 w-10 text-brand-600" />
                  <p className="mt-2 text-xs font-extrabold text-slate-900">
                    {doc.file}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Pratinjau langsung tidak tersedia untuk format ini. Unduh atau buka berkas untuk memeriksa.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Buka di Tab Baru
                </a>
                <a
                  href={resolvedUrl}
                  download={doc.file || `${doc.label || "dokumen"}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-100"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Unduh Berkas
                </a>
              </div>
            </div>
          ) : isKtp ? (
            <div className="mx-auto max-w-md rounded-2xl border border-sky-200 bg-linear-to-br from-sky-50 via-white to-brand-50 p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-sky-200/80 pb-2.5">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-widest text-sky-900">
                    Kartu Tanda Penduduk (Simulasi Pratinjau)
                  </p>
                  <p className="text-[11px] font-semibold text-slate-600">
                    Republik Indonesia
                  </p>
                </div>
                <IdCard className="h-6 w-6 text-sky-700" />
              </div>
              <div className="mt-4 grid grid-cols-[1fr_84px] gap-4 text-xs">
                <dl className="space-y-1.5">
                  <div>
                    <dt className="text-[10px] uppercase text-slate-600">
                      Nama Pemegang
                    </dt>
                    <dd className="font-bold text-slate-900">
                      {picName || "Penanggung Jawab EO"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase text-slate-600">
                      Organisasi Terkait
                    </dt>
                    <dd className="font-semibold text-slate-800">
                      {organizationName || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase text-slate-600">
                      Nama Berkas
                    </dt>
                    <dd className="font-mono text-[11px] text-slate-700 break-all">
                      {doc.file}
                    </dd>
                  </div>
                </dl>
                <div className="flex h-24 items-center justify-center rounded-xl border border-sky-200 bg-sky-100/70 text-[10px] font-bold text-sky-900">
                  Foto KTP
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900">
                    {doc.label}
                  </p>
                  <p className="truncate font-mono text-[11px] text-slate-600">
                    {doc.file}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-700">
                <p>
                  <span className="text-slate-600">Penyelenggara:</span>{" "}
                  <strong>{organizationName || "—"}</strong>
                </p>
                <p>
                  <span className="text-slate-600">Penanggung Jawab:</span>{" "}
                  <strong>{picName || "—"}</strong>
                </p>
                <div className="mt-3 space-y-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4">
                  <div className="h-2.5 w-3/4 rounded bg-slate-200" />
                  <div className="h-2.5 w-full rounded bg-slate-200" />
                  <div className="h-2.5 w-5/6 rounded bg-slate-200" />
                  <div className="h-2.5 w-2/3 rounded bg-slate-200" />
                </div>
              </div>
            </div>
          )}

          {!resolvedUrl && (
            <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-600">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-brand-700" />
              <span>
                Pratinjau dokumen contoh. Berkas baru yang diunggah EO akan tampil
                langsung di sini (siap disambungkan ke object storage backend).
              </span>
            </p>
          )}

          {doc.rejectReason && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
              <strong>Alasan penolakan sebelumnya:</strong> {doc.rejectReason}
            </div>
          )}
        </div>

        {/* Footer Aksi */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-6 py-3.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={onClose}
          >
            Tutup
          </Button>

          {canReview && doc.file && (
            <div className="flex flex-wrap items-center gap-2">
              {onReject && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  rounded="xl"
                  onClick={() => onReject(doc)}
                  leftIcon={<XCircle className="h-4 w-4" />}
                  className="border-rose-200 text-rose-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
                >
                  Tolak Berkas
                </Button>
              )}
              {onApprove && doc.status !== "TERVERIFIKASI" && (
                <Button
                  type="button"
                  size="sm"
                  rounded="xl"
                  onClick={() => onApprove(doc)}
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Setujui Berkas
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
