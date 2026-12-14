"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/button";
import { StatusBadge } from "@/components/table";
import { getDocumentPreview } from "@/features/organizers/api";

const DOC_STATUS_TONE = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu", tone: "warning" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  BELUM_DIUNGGAH: { label: "Belum diunggah", tone: "neutral" },
};

const WATERMARK_TILES = Array.from({ length: 12 }, (_, idx) => idx);

/**
 * Modal penampil dokumen legalitas EO (KTP, NPWP, Dokumen Legalitas).
 * - Memanggil getDocumentPreview(doc.id) untuk memperoleh alamat sementara.
 * - Menampilkan watermark tipis berulang "Hanya untuk verifikasi LMI Event".
 * - Tanpa tombol unduh atau tautan keluar.
 * - Membuang alamat sementara dari memori & memanggil URL.revokeObjectURL saat ditutup.
 */
export default function DocumentPreviewModal({
  open = false,
  document: doc = null,
  organizationName = "",
  onClose,
  onApprove,
  onReject,
  canReview = false,
}) {
  const [retryTick, setRetryTick] = useState(0);
  const [previewState, setPreviewState] = useState({
    docKey: "",
    loading: false,
    temporaryUrl: "",
    contentType: "",
    error: "",
  });

  const docId = doc?.id || "";
  const docFileUrl = doc?.fileUrl || doc?.dataUrl || "";
  const docLabel = doc?.label || "Dokumen";
  const docFile = doc?.file || "";
  const activeKey = open && docId ? `${docId}::${retryTick}` : "";

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !docId) {
      return undefined;
    }

    let active = true;
    let createdBlobUrl = "";

    getDocumentPreview(docId, {
      fileUrl: docFileUrl,
      label: docLabel,
      organizationName,
      file: docFile,
    })
      .then((res) => {
        if (!active) {
          if (res?.temporaryUrl?.startsWith("blob:")) {
            URL.revokeObjectURL(res.temporaryUrl);
          }
          return;
        }
        if (res?.temporaryUrl?.startsWith("blob:")) {
          createdBlobUrl = res.temporaryUrl;
        }
        setPreviewState({
          docKey: activeKey,
          loading: false,
          temporaryUrl: res?.temporaryUrl || "",
          contentType: res?.contentType || "",
          error: "",
        });
      })
      .catch((err) => {
        if (!active) return;
        setPreviewState({
          docKey: activeKey,
          loading: false,
          temporaryUrl: "",
          contentType: "",
          error:
            err?.message ||
            "Pratinjau dokumen gagal dimuat. Silakan coba lagi.",
        });
      });

    return () => {
      active = false;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
      // Buang alamat sementara dari memori komponen saat modal ditutup/berpindah dokumen.
      setPreviewState({
        docKey: "",
        loading: false,
        temporaryUrl: "",
        contentType: "",
        error: "",
      });
    };
  }, [open, docId, docFileUrl, docLabel, organizationName, docFile, activeKey]);

  if (!open || !doc) return null;

  const statusInfo =
    DOC_STATUS_TONE[doc.status] || DOC_STATUS_TONE.MENUNGGU_VERIFIKASI;

  const isCurrentKey = previewState.docKey === activeKey;
  const isLoading = !isCurrentKey || previewState.loading;
  const fetchError = isCurrentKey ? previewState.error : "";
  const temporaryUrl = isCurrentKey ? previewState.temporaryUrl : "";
  const resolvedMime =
    (isCurrentKey ? previewState.contentType : "") || doc.mimeType || "";

  const isImageFile =
    Boolean(temporaryUrl) &&
    (resolvedMime.startsWith("image/") ||
      temporaryUrl.startsWith("data:image/"));
  const isPdfFile =
    Boolean(temporaryUrl) &&
    (resolvedMime.includes("pdf") ||
      temporaryUrl.startsWith("data:application/pdf"));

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
            <p className="mt-0.5 text-xs text-slate-600">
              {doc.verifiedBy && doc.verifiedAtLabel
                ? `Diverifikasi oleh ${doc.verifiedBy}, ${doc.verifiedAtLabel}`
                : "Belum diverifikasi"}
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

        {/* Area Pratinjau Visual Berkas dengan Watermark */}
        <div className="bg-slate-100/80 p-6">
          {isLoading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white text-xs text-slate-600">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
              <span>Memuat pratinjau dokumen...</span>
            </div>
          ) : fetchError ? (
            <div className="flex h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center text-xs text-rose-800">
              <AlertCircle className="h-7 w-7 text-rose-600" />
              <div className="space-y-1">
                <p className="font-bold">Pratinjau dokumen gagal dimuat</p>
                <p className="max-w-sm text-rose-700">{fetchError}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={() => setRetryTick((prev) => prev + 1)}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                className="bg-white hover:translate-y-0"
              >
                Coba lagi
              </Button>
            </div>
          ) : temporaryUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm select-none">
              {isImageFile ? (
                <div className="p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={temporaryUrl}
                    alt={`Pratinjau ${doc.label}`}
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    className="mx-auto max-h-[55vh] w-full rounded-xl object-contain"
                  />
                </div>
              ) : isPdfFile ? (
                <iframe
                  src={`${temporaryUrl}#toolbar=0&navpanes=0`}
                  title={`Pratinjau PDF ${doc.label}`}
                  className="h-[55vh] w-full"
                />
              ) : (
                <div className="mx-auto max-w-lg p-8 text-center">
                  <FileText className="mx-auto h-10 w-10 text-brand-600" />
                  <p className="mt-2 text-xs font-extrabold text-slate-900">
                    {doc.label}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Format dokumen ini belum mendukung pratinjau langsung di
                    penampil.
                  </p>
                </div>
              )}

              {/* Watermark tipis berulang di atas seluruh pratinjau */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 grid grid-cols-3 grid-rows-4 items-center justify-items-center overflow-hidden"
              >
                {WATERMARK_TILES.map((tile) => (
                  <span
                    key={tile}
                    className="-rotate-24 whitespace-nowrap text-[11px] font-bold tracking-wide text-slate-900/18 sm:text-xs"
                  >
                    Hanya untuk verifikasi LMI Event
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
              <FileText className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-2 text-xs font-bold text-slate-700">
                Berkas belum tersedia untuk ditampilkan.
              </p>
            </div>
          )}

          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
            <ShieldCheck
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-brand-700"
            />
            <span>
              Dokumen bersifat rahasia dan hanya ditampilkan sementara untuk
              keperluan verifikasi LMI Event.
            </span>
          </p>

          {doc.rejectReason && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
              <strong>Alasan penolakan:</strong> {doc.rejectReason}
            </div>
          )}
        </div>

        {/* Footer Aksi (tanpa tombol unduh) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-6 py-3.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={onClose}
            className="hover:translate-y-0"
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
                  className="border-rose-200 text-rose-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 hover:translate-y-0"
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
                  className="bg-emerald-600 hover:bg-emerald-700 text-white hover:translate-y-0"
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
