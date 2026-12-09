"use client";

import { useEffect } from "react";
import { Info, Ruler, X } from "lucide-react";

/**
 * Ringkasan 1 baris dimensi + toleransi jahitan di bawah pill ukuran yang dipilih.
 */
export function SizeGuideInlineNote({ sizeGuide, selectedSize }) {
  if (!sizeGuide || !Array.isArray(sizeGuide.rows) || sizeGuide.rows.length === 0) {
    return null;
  }

  const matched = selectedSize
    ? sizeGuide.rows.find(
        (row) => String(row.size).toLowerCase() === String(selectedSize).toLowerCase()
      )
    : null;
  const tolerance = sizeGuide.tolerance || "±1–2 cm";

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 text-[11px] text-slate-600">
      <Ruler className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
      {matched ? (
        <span>
          Ukuran <strong className="text-slate-900">{matched.size}</strong>: Lebar dada{" "}
          <strong className="text-slate-900 tabular-nums">{matched.width} cm</strong> × Panjang{" "}
          <strong className="text-slate-900 tabular-nums">{matched.length} cm</strong>
          <span className="text-slate-400"> · </span>
          <span className="font-semibold text-amber-700">Toleransi {tolerance}</span>
        </span>
      ) : (
        <span>
          Toleransi ukuran{" "}
          <strong className="text-amber-700">{tolerance}</strong> — pilih ukuran atau buka{" "}
          <strong className="text-slate-800">Panduan Ukuran</strong> untuk detail cm.
        </span>
      )}
    </div>
  );
}

/**
 * Tombol pemicu modal panduan ukuran.
 */
export function SizeGuideTrigger({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50/70 px-2.5 py-1 text-[11px] font-bold text-brand-700 transition hover:border-brand-300 hover:bg-brand-100 cursor-pointer"
    >
      <Ruler className="h-3 w-3" aria-hidden="true" />
      <span>Panduan Ukuran</span>
    </button>
  );
}

/**
 * Modal tabel panduan ukuran (Lebar Dada × Panjang Badan) + catatan toleransi jahitan.
 */
export default function SizeGuideModal({
  open,
  onClose,
  title = "Panduan Ukuran",
  sizeGuide,
  selectedSize = "",
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !sizeGuide) return null;

  const rows = Array.isArray(sizeGuide.rows) ? sizeGuide.rows : [];
  const tolerance = sizeGuide.tolerance || "±1–2 cm";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="size-guide-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200">
              <Ruler className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="size-guide-modal-title"
                className="text-sm font-extrabold text-slate-900 sm:text-base"
              >
                Panduan Ukuran — {title}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {sizeGuide.fitNote && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                    {sizeGuide.fitNote}
                  </span>
                )}
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                  Toleransi {tolerance}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan ukuran"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] overflow-y-auto px-5 py-4 sm:px-6 space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5">Ukuran</th>
                  <th className="px-4 py-2.5">Lebar Dada (cm)</th>
                  <th className="px-4 py-2.5">Panjang Badan (cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const isSelected =
                    Boolean(selectedSize) &&
                    String(row.size).toLowerCase() === String(selectedSize).toLowerCase();
                  return (
                    <tr
                      key={row.size}
                      className={isSelected ? "bg-brand-50/70" : "bg-white hover:bg-slate-50/70"}
                    >
                      <td className="px-4 py-2.5 font-extrabold text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          <span>{row.size}</span>
                          {isSelected && (
                            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[9px] font-bold text-white">
                              Dipilih
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 tabular-nums">
                        {row.width} cm
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-700 tabular-nums">
                        {row.length} cm
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Info toleransi jahitan & cara ukur */}
          <div className="rounded-2xl border border-amber-200/90 bg-amber-50/70 p-3.5 text-xs text-amber-950 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
              <Info className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>Catatan Toleransi &amp; Cara Mengukur</span>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-[11px] leading-relaxed text-amber-900/90">
              <li>
                <strong>Toleransi jahitan {tolerance}</strong> pada lebar maupun panjang karena
                proses potong kain &amp; penjahitan konveksi.
              </li>
              <li>
                <strong>Lebar dada</strong> diukur mendatar dari ketiak kiri ke ketiak kanan;{" "}
                <strong>panjang badan</strong> diukur dari bahu tertinggi ke ujung bawah baju.
              </li>
              {sizeGuide.extraNote && <li>{sizeGuide.extraNote}</li>}
              <li>
                Jika ragu di antara dua ukuran, disarankan memilih <strong>1 ukuran lebih besar</strong>{" "}
                (ukuran pre-order tidak dapat ditukar di lokasi acara).
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-800 cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
