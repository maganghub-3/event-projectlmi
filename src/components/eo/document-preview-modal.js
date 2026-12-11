"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  X,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/button";
import { StatusBadge } from "@/components/table";
import { authFetch } from "@/lib/authClient";

const DOC_STATUS_TONE = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu verifikasi", tone: "warning" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  BELUM_DIUNGGAH: { label: "Belum diunggah", tone: "neutral" },
};

/**
 * Modal pratinjau dokumen legalitas EO (KTP, NPWP, Dokumen Legalitas).
 * Mendukung endpoint terproteksi (/api/verifikasi-penyelenggara/[id]/dokumen?jenis=...)
 * via authFetch -> Blob URL agar berfungsi dengan Bearer token maupun cookie.
 */
export default function DocumentPreviewModal({
  open = false,
  document: doc = null,
  onClose,
  onApprove,
  onReject,
  canReview = false,
}) {
  const rawUrl = doc?.fileUrl || doc?.dataUrl || "";
  const isProtectedApiUrl = rawUrl.startsWith("/api/");

  const [fetched, setFetched] = useState({
    sourceUrl: "",
    blobUrl: "",
    contentType: "",
    error: "",
  });

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !isProtectedApiUrl || !rawUrl) return undefined;

    let active = true;
    let objectUrl = "";

    authFetch(rawUrl, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(
            errJson.error || `Gagal memuat dokumen (HTTP ${res.status}).`
          );
        }
        const contentType =
          res.headers.get("content-type") || "application/octet-stream";
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!active) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setFetched({
          sourceUrl: rawUrl,
          blobUrl: objectUrl,
          contentType: contentType || blob.type || "",
          error: "",
        });
      })
      .catch((err) => {
        if (!active) return;
        setFetched({
          sourceUrl: rawUrl,
          blobUrl: "",
          contentType: "",
          error: err?.message || "Gagal memuat berkas dokumen dari server.",
        });
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, isProtectedApiUrl, rawUrl]);

  if (!open || !doc) return null;

  const statusInfo =
    DOC_STATUS_TONE[doc.status] || DOC_STATUS_TONE.MENUNGGU_VERIFIKASI;

  const loadingBlob = isProtectedApiUrl && fetched.sourceUrl !== rawUrl;
  const fetchError =
    isProtectedApiUrl && fetched.sourceUrl === rawUrl ? fetched.error : "";
  const resolvedUrl = isProtectedApiUrl
    ? fetched.sourceUrl === rawUrl
      ? fetched.blobUrl
      : ""
    : rawUrl;
  const resolvedMime =
    (isProtectedApiUrl && fetched.sourceUrl === rawUrl
      ? fetched.contentType
      : doc.mimeType) || "";

  const isImageFile =
    Boolean(resolvedUrl) &&
    (resolvedMime.startsWith("image/") ||
      resolvedUrl.startsWith("data:image/") ||
      /\.(png|jpe?g|webp|gif)(\?|$)/i.test(resolvedUrl));
  const isPdfFile =
    Boolean(resolvedUrl) &&
    (resolvedMime.includes("pdf") ||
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
              {doc.file || "Dokumen verifikasi"}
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
          {loadingBlob ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white text-xs text-slate-600">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
              <span>Memuat berkas dari server...</span>
            </div>
          ) : fetchError ? (
            <div className="flex h-56 flex-col items-center justify-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center text-xs text-rose-800">
              <AlertCircle className="h-7 w-7 text-rose-600" />
              <p className="font-bold">Berkas tidak dapat ditampilkan</p>
              <p className="max-w-sm text-rose-700">{fetchError}</p>
            </div>
          ) : resolvedUrl ? (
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
                    Pratinjau langsung tidak tersedia untuk format ini. Unduh
                    atau buka berkas untuk memeriksa.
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
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
              <FileText className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-2 text-xs font-bold text-slate-700">
                Berkas belum tersedia untuk ditampilkan.
              </p>
            </div>
          )}

          {doc.rejectReason && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
              <strong>Catatan sebelumnya:</strong> {doc.rejectReason}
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
