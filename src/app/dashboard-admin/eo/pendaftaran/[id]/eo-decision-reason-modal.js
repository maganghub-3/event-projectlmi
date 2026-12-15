"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, RotateCcw, ShieldAlert, X, XCircle } from "lucide-react";
import Button from "@/components/ui/button";

/**
 * Modal pemilihan alasan terstruktur + catatan bebas wajib untuk aksi:
 * - "revision" (Minta perbaikan)
 * - "reject"   (Tolak pengajuan)
 * - "revoke"   (Cabut persetujuan)
 */
export default function EoDecisionReasonModal({
  open = false,
  mode = "reject",
  organizationName = "",
  reasonOptions = [],
  busy = false,
  onClose,
  onSubmit,
}) {
  const [selectedReasonId, setSelectedReasonId] = useState("");
  const [note, setNote] = useState("");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !busy) onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const isDanger = mode === "reject" || mode === "revoke";
  const meta =
    mode === "revision"
      ? {
          title: "Minta Perbaikan Pengajuan",
          subtitle: `Pilih alasan utama dan jelaskan perbaikan yang perlu dilengkapi oleh '${organizationName}'.`,
          confirmLabel: "Lanjutkan Minta Perbaikan",
          notePlaceholder:
            "Contoh: Unggah ulang foto KTP dengan pencahayaan jelas tanpa bagian terpotong.",
          IconComp: RotateCcw,
          iconClass: "bg-brand-50 text-brand-700",
        }
      : mode === "revoke"
      ? {
          title: "Cabut Persetujuan Penyelenggara",
          subtitle: `Tindakan berbahaya. Pilih alasan pencabutan persetujuan untuk '${organizationName}'.`,
          confirmLabel: "Lanjutkan Cabut Persetujuan",
          notePlaceholder:
            "Jelaskan temuan atau dasar pencabutan persetujuan untuk dicatat di riwayat audit...",
          IconComp: ShieldAlert,
          iconClass: "bg-rose-100 text-rose-700",
        }
      : {
          title: "Tolak Pengajuan Penyelenggara",
          subtitle: `Pilih alasan penolakan dan berikan catatan yang jelas untuk '${organizationName}'.`,
          confirmLabel: "Lanjutkan Tolak Pengajuan",
          notePlaceholder:
            "Contoh: Dokumen legalitas yang dilampirkan tidak sesuai dengan nama organisasi.",
          IconComp: XCircle,
          iconClass: "bg-rose-100 text-rose-700",
        };

  const { IconComp } = meta;

  const handleSubmit = (event) => {
    event.preventDefault();
    const selectedOption = reasonOptions.find(
      (opt) => opt.id === selectedReasonId
    );
    const cleanNote = note.trim();

    if (!selectedOption) {
      setValidationError("Pilih salah satu alasan baku terlebih dahulu.");
      return;
    }
    if (!cleanNote) {
      setValidationError(
        "Catatan tambahan wajib diisi agar alasan keputusan jelas."
      );
      return;
    }

    setValidationError("");
    onSubmit?.({
      reasonId: selectedOption.id,
      reasonLabel: selectedOption.label,
      note: cleanNote,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="eo-decision-reason-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!busy) onClose?.();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        noValidate
        className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${meta.iconClass}`}
            >
              <IconComp className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3
                id="eo-decision-reason-title"
                className="text-base font-extrabold text-slate-900"
              >
                {meta.title}
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Tutup dialog alasan"
            className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-bold text-slate-800">
            Alasan utama <span className="text-rose-600">*</span>
          </legend>
          <div className="space-y-1.5">
            {reasonOptions.map((option) => {
              const checked = selectedReasonId === option.id;
              return (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition ${
                    checked
                      ? isDanger
                        ? "border-rose-300 bg-rose-50/70 text-rose-950 font-semibold"
                        : "border-brand-300 bg-brand-50/70 text-brand-950 font-semibold"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="eo-decision-reason"
                    value={option.id}
                    checked={checked}
                    disabled={busy}
                    onChange={() => {
                      setSelectedReasonId(option.id);
                      if (validationError) setValidationError("");
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                  />
                  <span>{option.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <label
            htmlFor="eo-decision-reason-note"
            className="block text-xs font-bold text-slate-800"
          >
            Catatan detail <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="eo-decision-reason-note"
            rows={3}
            disabled={busy}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              if (validationError) setValidationError("");
            }}
            placeholder={meta.notePlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-500 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-100"
          />
        </div>

        {validationError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="xl"
            disabled={busy}
            onClick={onClose}
            className="hover:translate-y-0"
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant={isDanger ? "danger" : "primary"}
            size="sm"
            rounded="xl"
            isLoading={busy}
            disabled={busy}
            className="hover:translate-y-0"
          >
            {meta.confirmLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}
