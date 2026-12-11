"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FileCheck2 } from "lucide-react";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import { getSessionSnapshot, subscribeSession } from "@/lib/session";
import { useAdminStore } from "@/data/admin-dashboard-store";
import { validateOrganizerName } from "@/lib/organizer-profile-validation";
import {
  EO_CATEGORY_OPTIONS,
  EO_TYPE_OPTIONS,
  getDocumentSlotsByJenis,
  getEoDraftServerSnapshot,
  getEoDraftSnapshot,
  subscribeEoDraft,
  writeEoDraft,
} from "@/lib/eo-registration-draft";
import EoRegistrationShell, { EoNextStepsCard } from "./eo-registration-shell";

const getServerSession = () => null;

const APP_STATUS_STYLE = {
  MENUNGGU: {
    label: "Menunggu Verifikasi Super Admin",
    cls: "bg-amber-100 text-amber-800",
  },
  REVISI: {
    label: "Perlu Revisi Data / Dokumen",
    cls: "bg-brand-100 text-brand-700",
  },
  DISETUJUI: {
    label: "Disetujui — Cek Email Akun EO",
    cls: "bg-emerald-100 text-emerald-800",
  },
  DITOLAK: {
    label: "Pengajuan Ditolak",
    cls: "bg-rose-100 text-rose-700",
  },
};

const NEXT_STEPS_STAGE_1 = [
  {
    bold: "Lengkapi dokumen legalitas & rekening.",
    desc: "Unggah KTP penanggung jawab, surat izin/SK/NIB, NPWP, serta rekening bank pencairan pada Tahap 2.",
  },
  {
    bold: "Tim Super Admin meninjau pengajuan.",
    desc: "Data organisasi dan dokumen legalitas Anda langsung masuk ke menu verifikasi Super Admin LMI Event.",
  },
  {
    bold: "Terima akun EO melalui email.",
    desc: "Jika disetujui, kami menghubungi Anda via email beserta akses akun khusus untuk membuat dan mempublikasikan event.",
  },
];

const inputCls =
  "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export default function EoStep1Info() {
  const router = useRouter();
  const { data } = useAdminStore();
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSession
  );

  const form = useSyncExternalStore(
    subscribeEoDraft,
    getEoDraftSnapshot,
    getEoDraftServerSnapshot
  );
  const [errors, setErrors] = useState({});

  const effectivePicName = form.picName || session?.name || "";
  const effectiveEmail = form.email || session?.email || "";
  const effectivePhone = form.phone || session?.whatsapp || "";

  const setField = (key, value) => {
    writeEoDraft({ [key]: value });
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const cleanEmail = effectiveEmail.trim().toLowerCase();
  const existingApp = cleanEmail
    ? (data.eoApplications || []).find(
        (a) => a.email.toLowerCase() === cleanEmail
      )
    : null;

  const validateStep1 = () => {
    const next = {};
    const nameErr = validateOrganizerName(form.name);
    if (nameErr) next.name = nameErr;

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
      next.picName = "Nama lengkap PIC wajib diisi sesuai KTP.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(effectiveEmail.trim())) {
      next.email = "Masukkan alamat email aktif yang valid.";
    }
    const digits = effectivePhone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 15) {
      next.phone = "Masukkan nomor WhatsApp/HP yang valid (9–15 digit).";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleContinue = (e) => {
    e.preventDefault();
    if (!validateStep1()) {
      notify.error("Mohon lengkapi data Tahap 1 yang masih kosong atau belum sesuai.");
      return;
    }

    writeEoDraft({
      ...form,
      name: form.name.trim(),
      city: form.city.trim(),
      portfolio: form.portfolio.trim(),
      description: form.description.trim(),
      picName: effectivePicName.trim(),
      email: effectiveEmail.trim().toLowerCase(),
      phone: effectivePhone.trim(),
      bankHolder: form.bankHolder || effectivePicName.trim(),
    });

    router.push("/penyelenggara/daftar/dokumen");
  };

  const docSlots = getDocumentSlotsByJenis(form.jenis);

  return (
    <EoRegistrationShell currentStep={1}>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* KOLOM KIRI: FORM TAHAP 1 */}
        <form
          onSubmit={handleContinue}
          noValidate
          className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8 lg:col-span-8"
        >
          {existingApp && (
            <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-extrabold text-amber-950">
                  Pengajuan untuk {existingApp.email} sudah tercatat ({existingApp.id})
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    (
                      APP_STATUS_STYLE[existingApp.status] ||
                      APP_STATUS_STYLE.MENUNGGU
                    ).cls
                  }`}
                >
                  {
                    (
                      APP_STATUS_STYLE[existingApp.status] ||
                      APP_STATUS_STYLE.MENUNGGU
                    ).label
                  }
                </span>
              </div>
              {existingApp.reviewNote && (
                <p className="text-amber-900">
                  <strong>Catatan Super Admin:</strong> {existingApp.reviewNote}
                </p>
              )}
              <p className="text-[11px] text-amber-800/90">
                Jika Anda mengirim ulang formulir ini, data dan berkas pengajuan sebelumnya akan diperbarui.
              </p>
            </div>
          )}

          {/* Bagian 1: Profil Organisasi */}
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                1. Profil Organisasi / Penyelenggara
              </h2>
              <p className="text-xs text-slate-500">
                Informasi utama penyelenggara yang akan ditinjau oleh tim Super Admin.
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
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.name}
                </p>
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
                  options={EO_CATEGORY_OPTIONS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Kota / Domisili Organisasi <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setField("city", e.target.value)}
                  placeholder="Contoh: Surabaya"
                  className={inputCls}
                />
                {errors.city && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.city}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Tautan Website / Media Sosial / Portofolio
                </label>
                <input
                  type="url"
                  value={form.portfolio}
                  onChange={(e) => setField("portfolio", e.target.value)}
                  placeholder="https://instagram.com/namaeo"
                  className={inputCls}
                />
                {errors.portfolio && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.portfolio}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Deskripsi Organisasi &amp; Rencana Event{" "}
                <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Jelaskan profil singkat komunitas/perusahaan Anda, pengalaman acara sebelumnya, atau konsep event yang ingin diselenggarakan..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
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
                Pastikan alamat email aktif — pemberitahuan verifikasi dan akun EO akan dikirimkan ke email ini.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Nama Lengkap PIC (Sesuai KTP){" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={effectivePicName}
                onChange={(e) => setField("picName", e.target.value)}
                placeholder="Nama lengkap penanggung jawab"
                className={inputCls}
              />
              {errors.picName && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.picName}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Email Aktif Penerima Akun EO{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={effectiveEmail}
                  onChange={(e) => setField("email", e.target.value)}
                  placeholder="nama@organisasi.id"
                  className={inputCls}
                />
                {errors.email && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Nomor WhatsApp / HP Aktif{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  value={effectivePhone}
                  onChange={(e) => setField("phone", e.target.value)}
                  placeholder="0812-3456-7890"
                  className={inputCls}
                />
                {errors.phone && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <Link
              href="/"
              className="text-xs font-bold text-slate-500 transition hover:text-slate-800"
            >
              Batal &amp; kembali
            </Link>
            <Button
              type="submit"
              size="lg"
              rounded="xl"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Lanjut ke Unggah Dokumen
            </Button>
          </div>
        </form>

        {/* KOLOM KANAN: KARTU "SETELAH INI" & PERSIAPAN DOKUMEN */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          <EoNextStepsCard items={NEXT_STEPS_STAGE_1} />

          <div className="space-y-3 rounded-3xl border border-brand-200/70 bg-brand-50/75 p-6">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-brand-700" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-900">
                Berkas Tahap 2 ({form.jenis})
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-brand-900/80">
              Siapkan 3 berkas wajib pada halaman berikutnya:{" "}
              <strong>KTP &amp; NPWP</strong> (JPG/PNG/WEBP/PDF, maks. 5 MB) serta{" "}
              <strong>Dokumen Legalitas</strong> (PDF, maks. 10 MB):
            </p>
            <ul className="space-y-2 text-xs text-slate-800">
              {docSlots.map((slot) => (
                <li key={slot.id} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                  <span>
                    <strong className="font-bold">{slot.label}</strong>{" "}
                    {slot.required ? (
                      <span className="text-[10px] font-bold text-rose-600">
                        (Wajib)
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-500">
                        (Opsional)
                      </span>
                    )}
                  </span>
                </li>
              ))}
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                <span>
                  <strong className="font-bold">Data Rekening Bank</strong>{" "}
                  <span className="text-[10px] font-bold text-rose-600">
                    (Wajib)
                  </span>
                </span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </EoRegistrationShell>
  );
}
