"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import { REPORT_EVENT_REASONS } from "@/constants/contact-organizer";

export default function ReportEventModal({ open, onClose, eventSlug, eventTitle }) {
  const [reason, setReason] = useState(REPORT_EVENT_REASONS[0].id);
  const [details, setDetails] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleClose = () => {
    setFieldErrors({});
    onClose?.();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setFieldErrors({});
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = {};
    if (details.trim().length < 10) {
      errors.details = "Jelaskan rincian laporan minimal 10 karakter.";
    }
    if (
      reporterEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail.trim())
    ) {
      errors.reporterEmail = "Format email pelapor tidak valid.";
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      // TODO: sambungkan ke endpoint backend saat tersedia.
      if (!website.trim() && typeof window !== "undefined") {
        const key = "lmi_event_reports_v1";
        const raw = window.localStorage.getItem(key);
        const existing = raw ? JSON.parse(raw) : [];
        const list = Array.isArray(existing) ? existing : [];
        list.unshift({
          id: `rep-${Date.now().toString(36)}`,
          eventSlug,
          eventTitle,
          reason,
          details: details.trim(),
          reporterEmail: reporterEmail.trim(),
          createdAt: new Date().toISOString(),
        });
        window.localStorage.setItem(key, JSON.stringify(list.slice(0, 100)));
      }

      notify.success(
        "Laporan acara diterima dan akan ditinjau tim LMI Event."
      );
      setDetails("");
      setReporterEmail("");
      setFieldErrors({});
      onClose?.();
    } catch {
      notify.error("Laporan belum dapat disimpan. Coba lagi beberapa saat lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Laporkan acara"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Laporkan Acara</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Bantu kami menjaga keamanan ekosistem untuk acara <strong>{eventTitle}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup modal laporan"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div aria-hidden="true" className="hidden">
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Alasan Laporan <span className="text-rose-500">*</span>
            </label>
            <FormSelect
              name="reportReason"
              value={reason}
              onValueChange={setReason}
              options={REPORT_EVENT_REASONS.map((item) => ({
                value: item.id,
                label: item.label,
              }))}
            />
          </div>

          <div>
            <label
              htmlFor="report-details"
              className="block text-xs font-bold text-slate-700"
            >
              Rincian Laporan <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="report-details"
              rows={4}
              value={details}
              maxLength={1000}
              onChange={(event) => {
                setDetails(event.target.value);
                if (fieldErrors.details) {
                  setFieldErrors((prev) => ({ ...prev, details: "" }));
                }
              }}
              placeholder="Jelaskan hal yang mencurigakan atau melanggar ketentuan..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            {fieldErrors.details && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.details}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="report-email"
              className="block text-xs font-bold text-slate-700"
            >
              Email Pelapor (opsional)
            </label>
            <input
              id="report-email"
              type="email"
              value={reporterEmail}
              onChange={(event) => {
                setReporterEmail(event.target.value);
                if (fieldErrors.reporterEmail) {
                  setFieldErrors((prev) => ({ ...prev, reporterEmail: "" }));
                }
              }}
              placeholder="nama@email.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            {fieldErrors.reporterEmail && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.reporterEmail}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
            >
              Batal
            </button>
            <Button type="submit" variant="danger" size="sm" rounded="xl" isLoading={submitting}>
              Kirim Laporan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
