"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Landmark,
  MailCheck,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  getRegisteredRawUploadFile,
  prepareDocumentUpload,
  submitEoRegistration,
} from "@/features/organizers/registration-service";
import { maskBankNumber } from "@/lib/organizer-profile-config";
import { validateBank } from "@/lib/organizer-profile-validation";
import {
  EO_BANK_OPTIONS,
  clearEoDraft,
  getDocumentSlotsByJenis,
  getEoDraftServerSnapshot,
  getEoDraftSnapshot,
  isStep1Complete,
  subscribeEoDraft,
  writeEoDraft,
} from "@/lib/eo-registration-draft";
import EoRegistrationShell, { EoNextStepsCard } from "../eo-registration-shell";

const NEXT_STEPS_STAGE_2 = [
  {
    bold: "Verifikasi berkas di menu Super Admin.",
    desc: "Tim LMI Event memeriksa kesesuaian KTP, surat izin/legalitas organisasi, dan kecocokan nama pemilik rekening.",
  },
  {
    bold: "Pemberitahuan & pengiriman akun via email.",
    desc: "Jika dokumen dinyatakan valid, EO akan dihubungi melalui email pendaftaran beserta kredensial akun Penyelenggara.",
  },
  {
    bold: "Jalankan & publikasikan event pertama Anda.",
    desc: "Masuk ke Dashboard EO menggunakan akun yang dikirimkan untuk mulai membuat event, kuota tiket, dan memantau transaksi.",
  },
];

const inputCls =
  "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

const subscribeHydration = () => () => {};
const getClientHydrated = () => true;
const getServerHydrated = () => false;

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function validateSlotFile(file, slot) {
  if (!file) return "File belum dipilih.";
  const allowedTypes = slot?.allowedTypes || [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
  ];
  const maxBytes = slot?.maxBytes || 5 * 1024 * 1024;
  const maxMb = Math.round(maxBytes / (1024 * 1024));
  const mime = String(file.type || "").toLowerCase();
  const ext = String(file.name || "").toLowerCase();

  const matchesPdf =
    allowedTypes.includes("application/pdf") &&
    (mime === "application/pdf" || ext.endsWith(".pdf"));
  const matchesImage =
    (allowedTypes.includes("image/jpeg") &&
      (mime === "image/jpeg" || ext.endsWith(".jpg") || ext.endsWith(".jpeg"))) ||
    (allowedTypes.includes("image/png") &&
      (mime === "image/png" || ext.endsWith(".png"))) ||
    (allowedTypes.includes("image/webp") &&
      (mime === "image/webp" || ext.endsWith(".webp")));

  if (!matchesPdf && !matchesImage) {
    return slot?.apiField === "dokumenLegal"
      ? "Dokumen legalitas harus berupa file PDF."
      : "Format file harus JPG, PNG, WEBP, atau PDF.";
  }
  if (file.size > maxBytes) {
    return `Ukuran berkas maksimal ${maxMb} MB.`;
  }
  return null;
}

export default function EoStep2Documents() {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    getClientHydrated,
    getServerHydrated
  );
  const draft = useSyncExternalStore(
    subscribeEoDraft,
    getEoDraftSnapshot,
    getEoDraftServerSnapshot
  );
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);

  const docSlots = getDocumentSlotsByJenis(draft.jenis);
  const step1Ready = isStep1Complete(draft);

  const updateDraftField = (key, value) => {
    writeEoDraft({ [key]: value });
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleFileChange = async (slot, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationErr = validateSlotFile(file, slot);
    if (validationErr) {
      setErrors((prev) => ({ ...prev, [`doc_${slot.id}`]: validationErr }));
      notify.error(`${slot.label}: ${validationErr}`);
      return;
    }

    const docMeta = await prepareDocumentUpload(file, slot);
    const nextDocs = { ...(draft.documents || {}), [slot.id]: docMeta };
    writeEoDraft({ documents: nextDocs });

    setErrors((prev) => {
      const next = { ...prev };
      delete next[`doc_${slot.id}`];
      return next;
    });
  };

  const handleRemoveFile = (slotId) => {
    const nextDocs = { ...(draft.documents || {}) };
    delete nextDocs[slotId];
    writeEoDraft({ documents: nextDocs });
  };

  const validateStep2 = () => {
    const next = {};

    for (const slot of docSlots) {
      const uploaded = draft.documents?.[slot.id];
      if (slot.required && !uploaded?.file) {
        next[`doc_${slot.id}`] = `Berkas ${slot.label} wajib diunggah.`;
      } else if (
        uploaded?.file &&
        !getRegisteredRawUploadFile(uploaded.rawFileKey)
      ) {
        next[`doc_${slot.id}`] =
          "Halaman dimuat ulang — silakan pilih ulang file ini sebelum mengirim.";
      }
    }

    const bankCheck = validateBank({
      name: draft.bankName,
      number: draft.bankNumber,
      holder: draft.bankHolder,
    });
    if (bankCheck.errors.name) next.bankName = bankCheck.errors.name;
    if (bankCheck.errors.number) next.bankNumber = bankCheck.errors.number;
    if (bankCheck.errors.holder) next.bankHolder = bankCheck.errors.holder;

    if (!agreed) {
      next.agreed =
        "Anda harus menyetujui pernyataan keaslian dokumen dan proses verifikasi Super Admin.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmitAll = async (e) => {
    e.preventDefault();
    if (!validateStep2()) {
      notify.error("Mohon lengkapi berkas wajib dan data rekening terlebih dahulu.");
      return;
    }

    const uploadedList = docSlots
      .map((slot) => draft.documents?.[slot.id])
      .filter((doc) => Boolean(doc?.file));

    const docsHtml = uploadedList
      .map(
        (doc) =>
          `<li style="margin:4px 0;"><strong>${escapeHtml(doc.label)}</strong>: <span style="font-family:monospace;color:#334155;">${escapeHtml(doc.file)}</span> (${escapeHtml(doc.sizeLabel)})</li>`
      )
      .join("");

    const confirmed = await notify.confirm({
      title: "Periksa Kesesuaian Data & Berkas",
      icon: "question",
      confirmText: "Ya, Berkas Sudah Sesuai — Kirim",
      cancelText: "Periksa Kembali",
      html: `
        <div style="text-align:left;font-size:13px;line-height:1.6;color:#334155;">
          <p style="margin-bottom:10px;">Pastikan seluruh data organisasi, berkas legalitas, dan rekening di bawah ini sudah benar serta terbaca jelas sebelum dikirim ke Super Admin:</p>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:12px 14px;margin-bottom:10px;">
            <p style="margin:0 0 4px;"><strong>Organisasi:</strong> ${escapeHtml(draft.name)} (${escapeHtml(draft.jenis)})</p>
            <p style="margin:0 0 4px;"><strong>Email Penerima Akun EO:</strong> <span style="color:#3b4197;font-weight:700;">${escapeHtml(draft.email)}</span></p>
            <p style="margin:0;"><strong>Rekening Pencairan:</strong> ${escapeHtml(draft.bankName)} · <span style="font-family:monospace;">${escapeHtml(draft.bankNumber)}</span> (a.n. ${escapeHtml(draft.bankHolder)})</p>
          </div>
          <p style="margin:0 0 4px;font-weight:700;color:#0f172a;">Berkas yang akan dikirim (${uploadedList.length} dokumen):</p>
          <ul style="margin:0 0 8px 18px;padding:0;list-style:disc;">${docsHtml}</ul>
        </div>
      `,
    });

    if (!confirmed) return;

    setSubmitting(true);
    try {
      const created = await submitEoRegistration({
        name: draft.name,
        jenis: draft.jenis,
        category: draft.category,
        city: draft.city,
        portfolio: draft.portfolio,
        description: draft.description,
        picName: draft.picName,
        email: draft.email,
        phone: draft.phone,
        documents: uploadedList,
        rekening: {
          namaBank: draft.bankName,
          nomorRekening: draft.bankNumber,
          nomorRekeningMasked: maskBankNumber(draft.bankNumber),
          namaPemilik: draft.bankHolder,
        },
      });

      clearEoDraft();
      setAgreed(false);
      setErrors({});
      setSubmittedApp(created);
      notify.success("Pengajuan EO & dokumen berhasil dikirim ke Super Admin!");
    } catch (err) {
      notify.error(err?.message || "Gagal mengirim pengajuan EO. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!hydrated) {
    return (
      <EoRegistrationShell currentStep={2}>
        <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center text-sm text-slate-500">
          Memuat data pengajuan...
        </div>
      </EoRegistrationShell>
    );
  }

  // Tampilan Sukses setelah Tahap 2 dikirim (hanya tampil jika tidak sedang mengisi pengajuan baru)
  if (submittedApp && !step1Ready) {
    const postSubmitSteps = [
      {
        bold: "Super Admin memverifikasi dokumen Anda.",
        desc: `Berkas KTP, dokumen legalitas, serta rekening pencairan "${submittedApp.name}" telah masuk ke antrean Verifikasi Dokumen Super Admin.`,
      },
      {
        bold: "Konfirmasi & pengiriman akun EO melalui email.",
        desc: `Jika pengajuan disetujui, tim LMI Event akan menghubungi ${submittedApp.email} dan mengirimkan akses akun Penyelenggara.`,
      },
      {
        bold: "Mulai buat dan publikasikan event.",
        desc: "Setelah menerima akun di email, masuk ke halaman Login untuk mengelola acara, kuota tiket, dan laporan penjualan.",
      },
    ];

    return (
      <EoRegistrationShell currentStep={0}>
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <MailCheck className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-extrabold text-amber-800">
                  Menunggu Verifikasi Dokumen Super Admin
                </span>
                <h2 className="pt-1 text-xl font-black text-slate-900 sm:text-2xl">
                  Pengajuan &amp; Dokumen EO Berhasil Dikirim!
                </h2>
                <p className="text-xs leading-relaxed text-slate-500">
                  Nomor Pengajuan:{" "}
                  <strong className="font-mono text-brand-700">
                    {submittedApp.id}
                  </strong>{" "}
                  • Dikirim pada {submittedApp.submittedAt}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-slate-500">Nama Penyelenggara</p>
                <p className="font-bold text-slate-900">
                  {submittedApp.name} ({submittedApp.jenis})
                </p>
                <p className="text-slate-500">
                  {submittedApp.category} • {submittedApp.city}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-slate-500">Kontak Penerima Akun EO</p>
                <p className="font-bold text-slate-900">{submittedApp.picName}</p>
                <p className="text-brand-700 font-semibold">
                  {submittedApp.email} • {submittedApp.phone}
                </p>
              </div>
              <div className="space-y-1 sm:col-span-2 border-t border-slate-200/70 pt-2.5">
                <p className="text-slate-500">
                  Berkas Terunggah ({submittedApp.documents?.length || 0} dokumen) &amp; Rekening
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(submittedApp.documents || []).map((doc) => (
                    <span
                      key={doc.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{doc.label}</span>
                    </span>
                  ))}
                  {submittedApp.rekening?.namaBank && (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-800">
                      <Landmark className="h-3.5 w-3.5 text-brand-700" />
                      <span>
                        {submittedApp.rekening.namaBank} ({submittedApp.rekening.nomorRekeningMasked})
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <EoNextStepsCard items={postSubmitSteps} title="Setelah ini" />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <Button href="/" variant="primary" rounded="xl">
                  Kembali ke Beranda
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  rounded="xl"
                  onClick={() => {
                    setSubmittedApp(null);
                    clearEoDraft();
                    router.push("/penyelenggara/daftar");
                  }}
                >
                  Ajukan Penyelenggara Lain
                </Button>
              </div>
              <Button
                href="/authentication/login"
                variant="outline"
                rounded="xl"
              >
                Ke Halaman Login
              </Button>
            </div>
          </div>
        </div>
      </EoRegistrationShell>
    );
  }

  // Guard apabila Tahap 1 belum diisi
  if (!step1Ready) {
    return (
      <EoRegistrationShell currentStep={2}>
        <div className="mx-auto max-w-xl space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-xs sm:p-8">
          <h2 className="text-lg font-extrabold text-slate-900">
            Lengkapi Data Tahap 1 Terlebih Dahulu
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-500">
            Informasi profil penyelenggara dan kontak PIC pada Tahap 1 belum
            lengkap. Silakan isi Tahap 1 sebelum mengunggah berkas legalitas.
          </p>
          <div className="pt-2">
            <Button
              href="/penyelenggara/daftar"
              variant="primary"
              rounded="xl"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
            >
              Isi Informasi EO (Tahap 1)
            </Button>
          </div>
        </div>
      </EoRegistrationShell>
    );
  }

  return (
    <EoRegistrationShell currentStep={2} canNavigateStep1>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* KOLOM KIRI: FORM UNGGAH DOKUMEN & REKENING */}
        <form
          onSubmit={handleSubmitAll}
          noValidate
          className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8 lg:col-span-8"
        >
          {/* Ringkasan Singkat Tahap 1 */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 text-xs">
              <p className="font-extrabold text-slate-900">
                {draft.name}{" "}
                <span className="ml-1 rounded bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 border border-brand-200">
                  {draft.jenis}
                </span>
              </p>
              <p className="mt-0.5 truncate text-slate-500">
                PIC: <strong>{draft.picName}</strong> • {draft.email} •{" "}
                {draft.phone}
              </p>
            </div>
            <Link
              href="/penyelenggara/daftar"
              className="shrink-0 text-xs font-bold text-brand-700 hover:underline"
            >
              Ubah Tahap 1
            </Link>
          </div>

          {/* Bagian 1: Unggah Dokumen Legalitas */}
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                1. Unggah Dokumen Legalitas ({draft.jenis})
              </h2>
              <p className="text-xs text-slate-500">
                Unggah 3 dokumen wajib: <strong>KTP</strong> &amp;{" "}
                <strong>NPWP</strong> (JPG/PNG/WEBP/PDF maks. 5 MB) serta{" "}
                <strong>Dokumen Legalitas</strong> (PDF maks. 10 MB).
              </p>
            </div>

            <div className="space-y-3.5">
              {docSlots.map((slot) => {
                const uploaded = draft.documents?.[slot.id];
                const fieldError = errors[`doc_${slot.id}`];

                return (
                  <div
                    key={slot.id}
                    className={`rounded-2xl border p-4 transition ${
                      fieldError
                        ? "border-rose-300 bg-rose-50/40"
                        : uploaded
                        ? "border-emerald-200 bg-emerald-50/35"
                        : "border-slate-200/90 bg-white"
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs sm:text-sm font-bold text-slate-900">
                            {slot.label}
                          </p>
                          {slot.required ? (
                            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600 border border-rose-200/80">
                              Wajib
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              Opsional
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">{slot.hint}</p>
                        {slot.formatLabel && (
                          <p className="text-[11px] font-semibold text-slate-400">
                            Format: {slot.formatLabel}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2 text-xs font-bold text-brand-700 transition hover:bg-brand-100">
                          <Upload className="h-3.5 w-3.5" />
                          <span>
                            {uploaded ? "Ganti Berkas" : "Pilih Berkas"}
                          </span>
                          <input
                            type="file"
                            accept={
                              slot.accept ||
                              ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                            }
                            onChange={(e) => handleFileChange(slot, e)}
                            className="sr-only"
                          />
                        </label>

                        {uploaded && (
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(slot.id)}
                            aria-label={`Hapus berkas ${slot.label}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {uploaded && (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-white px-3 py-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {uploaded.fileUrl &&
                          String(uploaded.mimeType || "").startsWith("image/") ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={uploaded.fileUrl}
                              alt={`Pratinjau ${slot.label}`}
                              className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 object-cover"
                            />
                          ) : (
                            <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                          )}
                          <span className="truncate font-semibold text-slate-800">
                            {uploaded.file}
                          </span>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            ({uploaded.sizeLabel})
                          </span>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          Siap Dikirim
                        </span>
                      </div>
                    )}

                    {fieldError && (
                      <p className="mt-2 text-xs font-medium text-rose-600">
                        {fieldError}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bagian 2: Rekening Pencairan Dana */}
          <div className="space-y-4 pt-2">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                2. Rekening Bank Pencairan Dana
              </h2>
              <p className="text-xs text-slate-500">
                Pastikan nama pemilik rekening sesuai dengan identitas PIC atau
                nama resmi organisasi/perusahaan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Nama Bank <span className="text-rose-500">*</span>
                </label>
                <FormSelect
                  name="bankName"
                  value={draft.bankName}
                  onValueChange={(val) => updateDraftField("bankName", val)}
                  options={EO_BANK_OPTIONS}
                />
                {errors.bankName && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.bankName}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Nomor Rekening <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={draft.bankNumber}
                  onChange={(e) =>
                    updateDraftField(
                      "bankNumber",
                      e.target.value.replace(/\D/g, "")
                    )
                  }
                  placeholder="Contoh: 1234567890"
                  maxLength={20}
                  className={inputCls}
                />
                {errors.bankNumber && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.bankNumber}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Nama Pemilik Rekening <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={draft.bankHolder}
                onChange={(e) => updateDraftField("bankHolder", e.target.value)}
                placeholder="Sesuai buku tabungan / rekening koran"
                className={inputCls}
              />
              {errors.bankHolder && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.bankHolder}
                </p>
              )}
            </div>
          </div>

          {/* Pernyataan Persetujuan */}
          <div className="pt-1">
            <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-600">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => {
                  setAgreed(e.target.checked);
                  if (errors.agreed) {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.agreed;
                      return next;
                    });
                  }
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand-600"
              />
              <span>
                Saya menyatakan seluruh informasi organisasi, berkas legalitas,
                dan rekening di atas adalah benar serta bersedia diverifikasi
                oleh Super Admin LMI Event.
              </span>
            </label>
            {errors.agreed && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.agreed}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <Link
              href="/penyelenggara/daftar"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 transition hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali ke Tahap 1</span>
            </Link>

            <Button
              type="submit"
              size="lg"
              rounded="xl"
              isLoading={submitting}
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Kirim Pengajuan &amp; Dokumen
            </Button>
          </div>
        </form>

        {/* KOLOM KANAN: KARTU "SETELAH INI" */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          <EoNextStepsCard items={NEXT_STEPS_STAGE_2} />

          <div className="rounded-3xl border border-amber-200/80 bg-amber-50/75 p-5 text-xs leading-relaxed text-amber-950">
            <p className="font-extrabold text-amber-900">
              Catatan Keamanan Dokumen
            </p>
            <p className="mt-1 text-amber-900/85">
              Seluruh dokumen identitas (KTP, NPWP, akta, dan rekening) bersifat
              rahasia, tidak ditampilkan ke publik, dan hanya diakses oleh Super
              Admin LMI Event untuk keperluan verifikasi penyelenggara.
            </p>
          </div>
        </aside>
      </div>
    </EoRegistrationShell>
  );
}
