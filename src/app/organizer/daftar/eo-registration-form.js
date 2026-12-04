"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import { getSessionSnapshot, subscribeSession } from "@/lib/session";
import {
  submitEoApplication,
  useAdminStore,
} from "@/data/admin-dashboard-store";

const getServerSession = () => null;

const EO_TYPE_OPTIONS = [
  { value: "PERORANGAN", label: "Perorangan / Kreator" },
  { value: "KOMUNITAS", label: "Komunitas / Organisasi" },
  { value: "PERUSAHAAN", label: "Perusahaan / Badan Usaha (PT/CV/Yayasan)" },
];

const CATEGORY_OPTIONS = [
  { value: "Festival Musik", label: "Festival & Konser Musik" },
  { value: "Sosial & Keagamaan", label: "Sosial, Kajian & Keagamaan" },
  { value: "Workshop & Seni", label: "Workshop, Kelas & Seni" },
  { value: "Teknologi & Bisnis", label: "Teknologi, Seminar & Bisnis" },
  { value: "Kuliner & Lifestyle", label: "Kuliner, Bazar & Lifestyle" },
  { value: "Olahraga", label: "Olahraga & Lari" },
  { value: "Lainnya", label: "Lainnya" },
];

const REQUIRED_DOCS_BY_TYPE = {
  PERORANGAN: [
    "KTP Penanggung Jawab (PIC)",
    "NPWP Pribadi (opsional, disarankan)",
    "Rekening Bank atas nama PIC",
  ],
  KOMUNITAS: [
    "KTP Penanggung Jawab (PIC)",
    "SK Komunitas / Surat Keterangan Organisasi",
    "Rekening Bank atas nama PIC atau Organisasi",
  ],
  PERUSAHAAN: [
    "NIB / SIUP Perusahaan",
    "Akta Pendirian & NPWP Badan Usaha",
    "KTP Penanggung Jawab (PIC)",
    "Rekening Bank atas nama Perusahaan",
  ],
};

const APP_STATUS_STYLE = {
  MENUNGGU: { label: "Menunggu Tinjauan Admin", cls: "bg-amber-100 text-amber-800" },
  REVISI: { label: "Perlu Revisi Data", cls: "bg-brand-100 text-brand-700" },
  DISETUJUI: { label: "Disetujui — Akun EO Aktif", cls: "bg-emerald-100 text-emerald-800" },
  DITOLAK: { label: "Pengajuan Ditolak", cls: "bg-rose-100 text-rose-700" },
};

const inputCls =
  "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export default function EoRegistrationForm() {
  const { data } = useAdminStore();
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSession
  );
  const [form, setForm] = useState({
    name: "",
    jenis: "KOMUNITAS",
    category: "Sosial & Keagamaan",
    city: "",
    description: "",
    portfolio: "",
    picName: null,
    email: null,
    phone: null,
    agreed: false,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);

  const effectivePicName = form.picName ?? session?.name ?? "";
  const effectiveEmail = form.email ?? session?.email ?? "";
  const effectivePhone = form.phone ?? session?.whatsapp ?? "";

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  // Cek apakah email ini sudah punya pengajuan sebelumnya
  const cleanEmail = effectiveEmail.trim().toLowerCase();
  const existingApp = cleanEmail
    ? (data.eoApplications || []).find(
        (a) => a.email.toLowerCase() === cleanEmail
      )
    : null;

  const validate = () => {
    const next = {};
    if (!form.name.trim() || form.name.trim().length < 3) {
      next.name = "Nama penyelenggara minimal 3 karakter.";
    }
    if (!form.city.trim()) {
      next.city = "Kota domisili wajib diisi.";
    }
    if (!form.description.trim() || form.description.trim().length < 20) {
      next.description = "Deskripsi singkat organisasi minimal 20 karakter.";
    }
    if (
      form.portfolio.trim() &&
      !/^https?:\/\/.+/i.test(form.portfolio.trim())
    ) {
      next.portfolio = "Gunakan tautan lengkap diawali https:// atau http://";
    }
    if (!effectivePicName.trim() || effectivePicName.trim().length < 2) {
      next.picName = "Nama lengkap PIC wajib diisi.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(effectiveEmail.trim())) {
      next.email = "Masukkan alamat email yang valid.";
    }
    const digits = effectivePhone.replace(/[^\d]/g, "");
    if (digits.length < 9 || digits.length > 15) {
      next.phone = "Masukkan nomor WhatsApp yang valid (9–15 digit).";
    }
    if (!form.agreed) {
      next.agreed = "Anda harus menyetujui Syarat & Ketentuan Penyelenggara.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) {
      notify.error("Periksa kembali data formulir yang masih perlu dilengkapi.");
      return;
    }

    setSubmitting(true);
    try {
      const created = submitEoApplication({
        ...form,
        picName: effectivePicName,
        email: effectiveEmail,
        phone: effectivePhone,
      });
      setSubmittedApp(created);
      notify.success("Pengajuan pendaftaran EO berhasil dikirim!");
    } finally {
      setSubmitting(false);
    }
  };

  const docsHint = REQUIRED_DOCS_BY_TYPE[form.jenis] || REQUIRED_DOCS_BY_TYPE.KOMUNITAS;

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-800">
      {/* Header Ringkas */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <Image
              src="/images/LMIbiru.png"
              alt="LMI Event"
              width={112}
              height={52}
              className="h-auto w-24 sm:w-28"
            />
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-xl px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Beranda
            </Link>
            <Link
              href="/authentication/login"
              className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700"
            >
              Masuk Akun
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Heading */}
        <div className="mb-8 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
            <Icon name="building" className="h-3.5 w-3.5" />
            Mitra Penyelenggara LMI Event
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-4xl">
            Daftar sebagai Penyelenggara (EO)
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Lengkapi profil organisasi dan kontak penanggung jawab di bawah ini. Tim Super Admin LMI Event akan meninjau pengajuan Anda sebelum mengaktifkan panel EO.
          </p>
        </div>

        {/* TAMPILAN SUKSES SETELAH SUBMIT */}
        {submittedApp ? (
          <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 space-y-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Icon name="checkBadge" className="h-7 w-7" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800">
                  Menunggu Tinjauan Admin
                </span>
                <h2 className="mt-1.5 text-xl font-black text-slate-900">
                  Pengajuan Pendaftaran Terkirim!
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Nomor Pengajuan:{" "}
                  <strong className="font-mono text-brand-700">{submittedApp.id}</strong> • Dikirim pada {submittedApp.submittedAt}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs space-y-1.5">
              <p><span className="text-slate-500">Nama Penyelenggara:</span> <strong>{submittedApp.name}</strong> ({submittedApp.jenis})</p>
              <p><span className="text-slate-500">Kategori &amp; Kota:</span> {submittedApp.category} • {submittedApp.city}</p>
              <p><span className="text-slate-500">Penanggung Jawab (PIC):</span> <strong>{submittedApp.picName}</strong> ({submittedApp.email} • {submittedApp.phone})</p>
            </div>

            <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4 text-xs text-brand-900 leading-relaxed">
              <strong>Langkah selanjutnya:</strong> Pengajuan Anda kini sudah masuk ke antrean{" "}
              <strong>Pendaftaran EO Baru</strong> di Dashboard Super Admin. Setelah disetujui, Anda dapat masuk ke Dashboard EO untuk mengunggah dokumen verifikasi &amp; rekening pencairan.
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button href="/" variant="primary" rounded="xl">
                Kembali ke Beranda
              </Button>
              <Button
                type="button"
                variant="outline"
                rounded="xl"
                onClick={() => {
                  setSubmittedApp(null);
                  setForm((prev) => ({
                    ...prev,
                    name: "",
                    city: "",
                    description: "",
                    portfolio: "",
                    agreed: false,
                  }));
                }}
              >
                Ajukan Penyelenggara Lain
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* KOLOM KIRI: FORMULIR PENDAFTARAN */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="lg:col-span-8 space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
            >
              {/* Banner Status Pengajuan Sebelumnya (jika email sudah pernah mendaftar) */}
              {existingApp && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-extrabold text-amber-900">
                      Pengajuan untuk {existingApp.email} sudah tercatat ({existingApp.id})
                    </p>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        (APP_STATUS_STYLE[existingApp.status] || APP_STATUS_STYLE.MENUNGGU).cls
                      }`}
                    >
                      {(APP_STATUS_STYLE[existingApp.status] || APP_STATUS_STYLE.MENUNGGU).label}
                    </span>
                  </div>
                  {existingApp.reviewNote && (
                    <p className="text-amber-900">
                      <strong>Catatan Admin:</strong> {existingApp.reviewNote}
                    </p>
                  )}
                </div>
              )}

              {/* Bagian 1: Profil Organisasi */}
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-extrabold text-slate-900">
                    1. Profil Organisasi / Penyelenggara
                  </h2>
                  <p className="text-xs text-slate-500">
                    Data ini akan tampil pada halaman peninjauan Super Admin.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Nama Penyelenggara / EO <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setField("name", e.target.value)}
                    placeholder="Contoh: Kolektif Nada Nusantara"
                    maxLength={60}
                    className={inputCls}
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.name}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Jenis Penyelenggara <span className="text-rose-500">*</span>
                    </label>
                    <FormSelect
                      name="eoJenis"
                      value={form.jenis}
                      onValueChange={(val) => setField("jenis", val)}
                      options={EO_TYPE_OPTIONS}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Kategori Acara Utama <span className="text-rose-500">*</span>
                    </label>
                    <FormSelect
                      name="eoCategory"
                      value={form.category}
                      onValueChange={(val) => setField("category", val)}
                      options={CATEGORY_OPTIONS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Kota / Domisili <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => setField("city", e.target.value)}
                      placeholder="Contoh: Surabaya"
                      className={inputCls}
                    />
                    {errors.city && (
                      <p className="mt-1 text-xs font-medium text-rose-600">{errors.city}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Tautan Website / Instagram / Portofolio
                    </label>
                    <input
                      type="url"
                      value={form.portfolio}
                      onChange={(e) => setField("portfolio", e.target.value)}
                      placeholder="https://instagram.com/namaeo"
                      className={inputCls}
                    />
                    {errors.portfolio && (
                      <p className="mt-1 text-xs font-medium text-rose-600">{errors.portfolio}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Deskripsi Singkat Organisasi &amp; Rencana Event{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={(e) => setField("description", e.target.value)}
                    placeholder="Ceritakan secara singkat profil komunitas/perusahaan Anda serta jenis acara yang akan diselenggarakan di LMI Event..."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                  {errors.description && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {errors.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Bagian 2: Data PIC */}
              <div className="space-y-4 pt-2">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-extrabold text-slate-900">
                    2. Data Penanggung Jawab (PIC)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Kontak pribadi PIC bersifat privat dan hanya digunakan untuk verifikasi oleh tim admin.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Nama Lengkap PIC <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={effectivePicName}
                    onChange={(e) => setField("picName", e.target.value)}
                    placeholder="Sesuai KTP"
                    className={inputCls}
                  />
                  {errors.picName && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.picName}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Email Akun / PIC <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={effectiveEmail}
                      onChange={(e) => setField("email", e.target.value)}
                      placeholder="nama@organisasi.id"
                      className={inputCls}
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Nomor WhatsApp Aktif <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={effectivePhone}
                      onChange={(e) => setField("phone", e.target.value)}
                      placeholder="0812-3456-7890"
                      className={inputCls}
                    />
                    {errors.phone && (
                      <p className="mt-1 text-xs font-medium text-rose-600">{errors.phone}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Persetujuan */}
              <div className="pt-1">
                <label className="flex items-start gap-3 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.agreed}
                    onChange={(e) => setField("agreed", e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand-600"
                  />
                  <span>
                    Saya menyatakan seluruh data di atas benar dan menyetujui{" "}
                    <strong>Syarat &amp; Ketentuan Penyelenggara</strong> serta proses peninjauan dokumen oleh Super Admin LMI Event.
                  </span>
                </label>
                {errors.agreed && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.agreed}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <Link
                  href="/"
                  className="text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  Batal &amp; kembali
                </Link>
                <Button
                  type="submit"
                  size="lg"
                  rounded="xl"
                  isLoading={submitting}
                  rightIcon={<Icon name="arrowRight" className="h-4 w-4" />}
                >
                  Kirim Pengajuan EO
                </Button>
              </div>
            </form>

            {/* KOLOM KANAN: ALUR PENINJAUAN & SYARAT DOKUMEN */}
            <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
              <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Alur Pendaftaran EO
                </h3>
                <ol className="space-y-3.5 text-xs text-slate-600">
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-extrabold text-white">
                      1
                    </span>
                    <div>
                      <p className="font-bold text-slate-900">Kirim Formulir Pendaftaran</p>
                      <p className="text-[11px] text-slate-500">
                        Data langsung masuk ke antrean Pendaftaran EO Baru di Dashboard Super Admin.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-extrabold text-brand-700">
                      2
                    </span>
                    <div>
                      <p className="font-bold text-slate-900">Peninjauan oleh Super Admin</p>
                      <p className="text-[11px] text-slate-500">
                        Admin meninjau kelayakan profil &amp; mengaktifkan akses Dashboard EO Anda.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold/25 text-[11px] font-extrabold text-amber-900">
                      3
                    </span>
                    <div>
                      <p className="font-bold text-slate-900">Unggah Dokumen &amp; Rekening</p>
                      <p className="text-[11px] text-slate-500">
                        Lengkapi KYC &amp; rekening pencairan di Dashboard EO untuk mulai jual tiket resmi.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>

              <div className="rounded-3xl border border-gold/40 bg-amber-50/70 p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Icon name="shield" className="h-4 w-4 text-amber-700" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                    Dokumen Tahap Verifikasi ({form.jenis})
                  </h3>
                </div>
                <p className="text-[11px] text-amber-900/80">
                  Siapkan dokumen berikut untuk diunggah setelah pengajuan pendaftaran disetujui:
                </p>
                <ul className="space-y-1.5 text-xs font-semibold text-amber-950">
                  {docsHint.map((doc) => (
                    <li key={doc} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-gold shrink-0" />
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
