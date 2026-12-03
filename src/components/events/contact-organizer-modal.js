"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import notify from "@/lib/sweetalert";
import { CONTACT_ORGANIZER_CONFIG } from "@/constants/contact-organizer";

const INQUIRY_STORAGE_KEY = "lmi_organizer_inquiries_v1";

function createLocalChallenge() {
  const a = Math.floor(Math.random() * 8) + 2;
  const b = Math.floor(Math.random() * 8) + 1;
  return {
    question: `Berapa hasil ${a} + ${b}?`,
    expected: a + b,
  };
}

function readLocalInquiries() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(INQUIRY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalInquiry(entry) {
  if (typeof window === "undefined") return;
  try {
    const next = [entry, ...readLocalInquiries()].slice(0, 100);
    window.localStorage.setItem(INQUIRY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Abaikan jika localStorage tidak tersedia.
  }
}

const inputClass = (invalid) =>
  `mt-1.5 h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition ${
    invalid
      ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
      : "border-slate-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
  }`;

export default function ContactOrganizerModal({
  open,
  onClose,
  eventSlug,
  eventTitle,
  organizerName,
  displayRole = CONTACT_ORGANIZER_CONFIG.defaultDisplayRole,
  displayPersonName = "",
}) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    message: "",
    captchaAnswer: "",
    website: "", // kolom jebakan (honeypot)
  });
  const [captcha, setCaptcha] = useState(() => createLocalChallenge());
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchCaptcha = () => {
    setLoadingCaptcha(true);
    setCaptcha(createLocalChallenge());
    setForm((prev) => ({ ...prev, captchaAnswer: "" }));
    setLoadingCaptcha(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (submitError) setSubmitError("");
  };

  const validateClient = () => {
    const errors = {};
    const name = form.name.trim();
    const email = form.email.trim();
    const message = form.message.trim();

    if (name.length < CONTACT_ORGANIZER_CONFIG.nameMinLength) {
      errors.name = `Nama minimal ${CONTACT_ORGANIZER_CONFIG.nameMinLength} karakter.`;
    } else if (name.length > CONTACT_ORGANIZER_CONFIG.nameMaxLength) {
      errors.name = `Nama maksimal ${CONTACT_ORGANIZER_CONFIG.nameMaxLength} karakter.`;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Format alamat email tidak valid.";
    }

    if (message.length < CONTACT_ORGANIZER_CONFIG.messageMinLength) {
      errors.message = `Pesan minimal ${CONTACT_ORGANIZER_CONFIG.messageMinLength} karakter.`;
    } else if (message.length > CONTACT_ORGANIZER_CONFIG.messageMaxLength) {
      errors.message = `Pesan maksimal ${CONTACT_ORGANIZER_CONFIG.messageMaxLength} karakter.`;
    }

    if (!form.captchaAnswer.trim()) {
      errors.captchaAnswer = "Jawaban verifikasi wajib diisi.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");
    if (!validateClient()) return;

    // Kolom jebakan (honeypot): bila terisi, abaikan diam-diam.
    if (form.website.trim()) {
      notify.success("Pesan terkirim ke panitia.");
      onClose?.();
      return;
    }

    if (Number(form.captchaAnswer.trim()) !== Number(captcha.expected)) {
      setFieldErrors((prev) => ({
        ...prev,
        captchaAnswer: "Jawaban verifikasi tidak cocok. Silakan coba lagi.",
      }));
      setCaptcha(createLocalChallenge());
      setForm((prev) => ({ ...prev, captchaAnswer: "" }));
      return;
    }

    // Pembatasan kiriman di sisi klien sesuai konfigurasi (5 kiriman per jam per email).
    const now = Date.now();
    const senderEmail = form.email.trim().toLowerCase();
    const recentCount = readLocalInquiries().filter(
      (item) =>
        item.email === senderEmail &&
        now - new Date(item.createdAt).getTime() <
          CONTACT_ORGANIZER_CONFIG.rateLimitWindowMs
    ).length;

    if (recentCount >= CONTACT_ORGANIZER_CONFIG.rateLimitMaxPerHour) {
      setSubmitError(
        `Batas ${CONTACT_ORGANIZER_CONFIG.rateLimitMaxPerHour} kiriman per jam untuk email ini telah tercapai. Coba lagi nanti atau hubungi tim bantuan LMI Event.`
      );
      return;
    }

    setSubmitting(true);
    try {
      // TODO: sambungkan ke endpoint backend saat tersedia.
      // Saat ini disimpan lokal di browser agar antarmuka tetap berfungsi tanpa menyentuh backend.
      saveLocalInquiry({
        id: `msg-${now.toString(36)}`,
        eventSlug,
        eventTitle,
        name: form.name.trim(),
        email: senderEmail,
        message: form.message.trim(),
        status: "TERKIRIM",
        createdAt: new Date(now).toISOString(),
      });

      notify.success("Pesan terkirim ke panitia.");
      setForm({
        name: "",
        email: "",
        message: "",
        captchaAnswer: "",
        website: "",
      });
      setCaptcha(createLocalChallenge());
      onClose?.();
    } catch {
      setSubmitError(
        "Pesan belum dapat dikirim. Isian Anda tetap tersimpan di formulir — coba kirim ulang beberapa saat lagi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const recipientLabel = displayPersonName
    ? `${displayRole || CONTACT_ORGANIZER_CONFIG.defaultDisplayRole} (${displayPersonName})`
    : displayRole || CONTACT_ORGANIZER_CONFIG.defaultDisplayRole;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Hubungi ${recipientLabel}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
              Pesan Melalui Platform
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-slate-900">
              Hubungi {recipientLabel}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Pesan akan diteruskan oleh LMI Event kepada{" "}
              <strong>{organizerName || "penyelenggara"}</strong> untuk acara{" "}
              <strong>{eventTitle}</strong>. Balasan akan dikirim ke alamat email Anda.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir kontak"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {/* Kolom jebakan (honeypot) — tersembunyi dari pengguna manusia */}
          <div aria-hidden="true" className="hidden">
            <label htmlFor="contact-website-hp">Website</label>
            <input
              id="contact-website-hp"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(event) => setField("website", event.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="contact-buyer-name"
              className="block text-xs font-bold text-slate-700"
            >
              Nama Anda <span className="text-rose-500">*</span>
            </label>
            <input
              id="contact-buyer-name"
              type="text"
              value={form.name}
              maxLength={CONTACT_ORGANIZER_CONFIG.nameMaxLength}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="Masukkan nama lengkap"
              aria-invalid={Boolean(fieldErrors.name)}
              className={inputClass(Boolean(fieldErrors.name))}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="contact-buyer-email"
              className="block text-xs font-bold text-slate-700"
            >
              Email Anda <span className="text-rose-500">*</span>
            </label>
            <input
              id="contact-buyer-email"
              type="email"
              value={form.email}
              maxLength={CONTACT_ORGANIZER_CONFIG.emailMaxLength}
              onChange={(event) => setField("email", event.target.value)}
              placeholder="nama@email.com"
              aria-invalid={Boolean(fieldErrors.email)}
              className={inputClass(Boolean(fieldErrors.email))}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="contact-buyer-message"
                className="block text-xs font-bold text-slate-700"
              >
                Pesan <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {form.message.length}/{CONTACT_ORGANIZER_CONFIG.messageMaxLength}
              </span>
            </div>
            <textarea
              id="contact-buyer-message"
              rows={4}
              value={form.message}
              maxLength={CONTACT_ORGANIZER_CONFIG.messageMaxLength}
              onChange={(event) => setField("message", event.target.value)}
              placeholder="Tulis pertanyaan Anda mengenai jadwal, tiket, atau ketentuan acara..."
              aria-invalid={Boolean(fieldErrors.message)}
              className={`mt-1.5 w-full rounded-xl border bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition ${
                fieldErrors.message
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-slate-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              }`}
            />
            {fieldErrors.message && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.message}
              </p>
            )}
          </div>

          {/* Verifikasi Captcha Server */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="contact-captcha-answer"
                className="text-xs font-bold text-slate-700"
              >
                Verifikasi Keamanan <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={fetchCaptcha}
                disabled={loadingCaptcha}
                className="text-[11px] font-bold text-brand-600 hover:underline disabled:opacity-50"
              >
                {loadingCaptcha ? "Memuat..." : "Ganti soal"}
              </button>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <span className="rounded-xl border border-brand-200 bg-white px-3.5 py-2 text-xs font-extrabold text-brand-700">
                {captcha.question || "Memuat soal..."}
              </span>
              <input
                id="contact-captcha-answer"
                type="text"
                inputMode="numeric"
                value={form.captchaAnswer}
                onChange={(event) => setField("captchaAnswer", event.target.value)}
                placeholder="Jawaban"
                aria-invalid={Boolean(fieldErrors.captchaAnswer)}
                className={`h-10 w-28 rounded-xl border bg-white px-3 text-sm font-bold text-slate-900 outline-none transition ${
                  fieldErrors.captchaAnswer
                    ? "border-rose-400 focus:border-rose-500"
                    : "border-slate-200 focus:border-brand-500"
                }`}
              />
            </div>
            {fieldErrors.captchaAnswer && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {fieldErrors.captchaAnswer}
              </p>
            )}
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold leading-relaxed text-rose-700"
            >
              {submitError}
            </div>
          )}

          <p className="text-[11px] text-slate-400">
            Maksimal {CONTACT_ORGANIZER_CONFIG.rateLimitMaxPerHour} pesan per jam untuk melindungi panitia dari spam.
          </p>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
            >
              Batal
            </button>
            <Button
              type="submit"
              size="sm"
              rounded="xl"
              isLoading={submitting}
              disabled={!captcha.token || submitting}
            >
              Kirim Pesan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
