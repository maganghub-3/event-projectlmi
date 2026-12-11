"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  KeyRound,
  Landmark,
  Mail,
  Phone,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/table";
import DocumentPreviewModal from "@/components/eo/document-preview-modal";
import notify from "@/lib/sweetalert";
import {
  EO_APPLICATION_STATUS,
  EO_APPLICATION_STATUS_META,
  EO_JENIS_LABELS,
  EO_REVIEW_TARGET_BUSINESS_DAYS,
} from "@/constants/eo-applications";
import {
  approveEoApplication,
  buildEoApprovalMailto,
  buildEoCredentialsCopyText,
  getEoApplicationById,
  rejectEoApplication,
} from "@/features/organizers/api";
import { refreshSidebarCounts } from "@/features/admin/sidebar-counts-context";

const DOC_STATUS_META = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu verifikasi", tone: "warning" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  BELUM_DIUNGGAH: { label: "Belum diunggah", tone: "neutral" },
};

export default function EoApplicationReviewView({ id }) {
  const searchParams = useSearchParams();
  const returnQuery = searchParams.get("returnQuery") || "";
  const backHref = returnQuery
    ? `/dashboard-admin/eo/pendaftaran?${returnQuery}`
    : "/dashboard-admin/eo/pendaftaran";

  const [loadedState, setLoadedState] = useState({
    id: null,
    item: null,
    error: "",
  });
  const [previewDoc, setPreviewDoc] = useState(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [revealBankNumber, setRevealBankNumber] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Hasil persetujuan terbaru dari backend (email terkirim / fallback kataSandiSementara)
  const [approvalResult, setApprovalResult] = useState(null);
  const [credentialsModalOpen, setCredentialsModalOpen] = useState(false);
  const [showTempPassword, setShowTempPassword] = useState(true);
  const [copiedField, setCopiedField] = useState("");

  const loading = loadedState.id !== id;
  const item = loadedState.id === id ? loadedState.item : null;
  const loadError = loadedState.id === id ? loadedState.error : "";
  const notFound = !loading && !loadError && !item;

  useEffect(() => {
    let active = true;
    getEoApplicationById(id)
      .then((found) => {
        if (!active) return;
        setLoadedState({ id, item: found || null, error: "" });
      })
      .catch((err) => {
        if (!active) return;
        setLoadedState({
          id,
          item: null,
          error: err?.message || "Gagal memuat detail pengajuan EO.",
        });
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-5" role="status" aria-live="polite">
        <span className="sr-only">Memuat detail pengajuan EO...</span>
        <Skeleton className="h-9 w-44 rounded-xl" />
        <Skeleton className="h-28 w-full rounded-3xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <Skeleton className="h-72 w-full rounded-3xl" />
            <Skeleton className="h-52 w-full rounded-3xl" />
          </div>
          <div className="space-y-5 lg:col-span-4">
            <Skeleton className="h-80 w-full rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs space-y-4">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertCircle className="h-6 w-6" />
        </span>
        <h2 className="text-lg font-extrabold text-slate-900">
          Gagal Memuat Pengajuan EO
        </h2>
        <p className="text-xs leading-relaxed text-slate-600">{loadError}</p>
        <div className="pt-1">
          <Button
            href={backHref}
            variant="outline"
            size="sm"
            rounded="xl"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
          >
            Kembali ke Pengajuan EO
          </Button>
        </div>
      </div>
    );
  }

  if (notFound || !item) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-xs space-y-4">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
          <AlertCircle className="h-6 w-6" />
        </span>
        <h2 className="text-lg font-extrabold text-slate-900">
          Pengajuan EO tidak ditemukan
        </h2>
        <p className="text-xs leading-relaxed text-slate-600">
          Data pengajuan dengan ID <strong className="font-mono">{id}</strong>{" "}
          tidak tersedia di database.
        </p>
        <div className="pt-1">
          <Button
            href={backHref}
            variant="outline"
            size="sm"
            rounded="xl"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
          >
            Kembali ke Pengajuan EO
          </Button>
        </div>
      </div>
    );
  }

  const statusMeta =
    EO_APPLICATION_STATUS_META[item.status] ||
    EO_APPLICATION_STATUS_META.MENUNGGU;
  const isFinalized =
    item.status === EO_APPLICATION_STATUS.DISETUJUI ||
    item.status === EO_APPLICATION_STATUS.DITOLAK;

  const tempPassword = approvalResult?.kataSandiSementara || "";
  const emailSent = Boolean(approvalResult?.email?.terkirim);
  const emailError = approvalResult?.email?.error || "";

  const handleCopyText = async (text, key, label) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      notify.toast(`${label} disalin ke clipboard.`);
      setTimeout(() => {
        setCopiedField((prev) => (prev === key ? "" : prev));
      }, 2000);
    } catch {
      notify.error("Gagal menyalin ke clipboard.");
    }
  };

  const handleApproveApplication = async () => {
    const ok = await notify.confirm({
      title: "Setujui Pengajuan & Buat Akun EO?",
      text: `Sistem akan membuat akun Penyelenggara aktif untuk "${item.organizationName}" dengan email ${item.email}, membuat kata sandi sementara otomatis, dan mengirimkannya ke email pendaftar.`,
      confirmText: "Ya, Setujui & Buat Akun",
      cancelText: "Batal",
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const res = await approveEoApplication(item.id, { note: decisionNote });
      setLoadedState({ id, item: res.item, error: "" });
      setApprovalResult(res);
      setDecisionNote("");
      setCredentialsModalOpen(true);
      refreshSidebarCounts();

      if (res.email?.terkirim) {
        notify.success(
          `Akun EO "${item.organizationName}" dibuat dan email aktivasi terkirim ke ${item.email}!`
        );
      } else {
        notify.warning(
          `Akun EO "${item.organizationName}" berhasil dibuat, tetapi pengiriman email otomatis gagal. Salin kata sandi sementara pada jendela berikut.`
        );
      }
    } catch (err) {
      notify.error(
        err?.message || "Gagal menyetujui pengajuan dan membuat akun EO."
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectApplication = async () => {
    const cleanNote = decisionNote.trim();
    if (!cleanNote) {
      notify.error("Isi alasan penolakan pengajuan terlebih dahulu.");
      return;
    }
    const ok = await notify.confirm({
      title: "Tolak Pengajuan EO?",
      text: `Pengajuan "${item.organizationName}" akan ditolak dengan catatan yang Anda tuliskan.`,
      confirmText: "Ya, Tolak Pengajuan",
      cancelText: "Batal",
      danger: true,
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const res = await rejectEoApplication(item.id, { note: cleanNote });
      setLoadedState({ id, item: res.item, error: "" });
      setDecisionNote("");
      refreshSidebarCounts();
      notify.warning(`Pengajuan "${item.organizationName}" ditolak.`);
    } catch (err) {
      notify.error(err?.message || "Gagal menolak pengajuan EO.");
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Baris Kembali */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button
          href={backHref}
          variant="outline"
          size="sm"
          rounded="xl"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          className="w-full justify-center hover:translate-y-0 sm:w-auto"
        >
          Kembali ke Pengajuan EO
        </Button>
      </div>

      {/* Ringkasan Header Pengajuan */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                #{item.id}
              </span>
              <StatusBadge
                label={statusMeta.label}
                tone={statusMeta.tone}
                tooltip={statusMeta.tooltip}
              />
              {item.isOverdue && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                  <Clock className="h-3 w-3" />
                  <span>
                    Melewati target {EO_REVIEW_TARGET_BUSINESS_DAYS} hari kerja
                  </span>
                </span>
              )}
            </div>

            <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
              {item.organizationName}
            </h2>
            <p className="text-xs text-slate-600">
              {[
                EO_JENIS_LABELS[item.jenis] || item.jenis,
                item.category,
                item.city,
              ]
                .filter(Boolean)
                .join(" · ") || item.email}{" "}
              · Diajukan{" "}
              <strong className="text-slate-800">
                {item.submittedDateTimeLabel}
              </strong>{" "}
              ({item.submittedRelativeLabel})
            </p>
          </div>

          {item.status === EO_APPLICATION_STATUS.DISETUJUI && item.email && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {approvalResult && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  rounded="xl"
                  onClick={() => setCredentialsModalOpen(true)}
                  leftIcon={<KeyRound className="h-4 w-4" />}
                  className="hover:translate-y-0"
                >
                  Lihat Hasil Aktivasi
                </Button>
              )}
              <a
                href={buildEoApprovalMailto(item, {
                  temporaryPassword: tempPassword,
                })}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
              >
                <Mail className="h-4 w-4" />
                <span>Kirim Info via Email</span>
              </a>
            </div>
          )}
        </div>
      </section>

      {/* GRID 2 KOLOM: KIRI DOKUMEN & DATA PENGAJUAN, KANAN PANEL KEPUTUSAN */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* KOLOM KIRI */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. DOKUMEN LEGALITAS & IDENTITAS */}
          <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  1. Dokumen Legalitas &amp; Identitas
                </h3>
                <p className="text-xs text-slate-600">
                  Periksa seluruh berkas yang diunggah pendaftar sebelum
                  menyetujui atau menolak pengajuan.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {item.uploadedDocsCount}/{item.requiredDocsCount} berkas
                  terunggah
                </span>
              </span>
            </div>

            <div className="space-y-3">
              {item.documents.map((doc) => {
                const docMeta =
                  DOC_STATUS_META[doc.status] ||
                  DOC_STATUS_META.MENUNGGU_VERIFIKASI;

                return (
                  <div
                    key={doc.id}
                    className={`rounded-2xl border p-4 transition ${
                      doc.status === "DITOLAK"
                        ? "border-rose-200 bg-rose-50/40"
                        : doc.status === "TERVERIFIKASI"
                        ? "border-emerald-200 bg-emerald-50/30"
                        : "border-slate-200 bg-slate-50/60"
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-700">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs sm:text-sm font-bold text-slate-900">
                              {doc.label}
                            </p>
                            <StatusBadge
                              label={docMeta.label}
                              tone={docMeta.tone}
                            />
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {doc.hint}
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        rounded="lg"
                        onClick={() => setPreviewDoc(doc)}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        className="h-9 shrink-0 px-3 text-xs hover:translate-y-0"
                      >
                        Pratinjau Berkas
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. PROFIL PENYELENGGARA & REKENING */}
          <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Building2 className="h-4 w-4 text-brand-700" />
              <h3 className="text-base font-extrabold text-slate-900">
                2. Data Pengajuan &amp; Rekening Pencairan
              </h3>
            </div>

            <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-slate-600">
                  Nama Penyelenggara / EO
                </dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {item.organizationName}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">
                  Jenis &amp; Kategori Utama
                </dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {[
                    EO_JENIS_LABELS[item.jenis] || item.jenis,
                    item.category,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">Kota Domisili</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {item.city || "—"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">
                  Website / Portofolio
                </dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {item.portfolio ? (
                    <a
                      href={item.portfolio}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                    >
                      <span className="max-w-64 truncate">{item.portfolio}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ) : (
                    <span className="font-normal text-slate-500">
                      Tidak dilampirkan
                    </span>
                  )}
                </dd>
              </div>
              {item.description && (
                <div className="sm:col-span-2">
                  <dt className="font-semibold text-slate-600">
                    Deskripsi Organisasi &amp; Rencana Event
                  </dt>
                  <dd className="mt-1 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 leading-relaxed text-slate-800">
                    {item.description}
                  </dd>
                </div>
              )}
              <div className="sm:col-span-2 rounded-2xl border border-brand-200/70 bg-brand-50/50 p-4 space-y-2.5">
                <p className="text-xs font-extrabold text-brand-900">
                  Kontak Penanggung Jawab (PIC)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-slate-600">Nama PIC</p>
                    <p className="mt-0.5 font-bold text-slate-900">
                      {item.picName || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-600">Email Penerima Akun EO</p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-mono font-bold text-slate-900 break-all">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-brand-700" />
                      <span>{item.email || "—"}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-600">Nomor WhatsApp PIC</p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      <span>{item.phone || "—"}</span>
                    </p>
                  </div>
                </div>
              </div>
              <div className="sm:col-span-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Landmark className="h-4 w-4 text-brand-700" />
                    <span className="font-bold text-slate-900">
                      Nomor Rekening Bank Pencairan
                    </span>
                  </div>
                  {item.rekening?.nomorRekening && (
                    <button
                      type="button"
                      onClick={() => setRevealBankNumber((v) => !v)}
                      className="text-[11px] font-bold text-brand-700 hover:underline cursor-pointer"
                    >
                      {revealBankNumber ? "Sembunyikan" : "Lihat penuh"}
                    </button>
                  )}
                </div>
                <p className="mt-1.5 font-mono text-sm font-extrabold text-slate-900">
                  {revealBankNumber
                    ? item.rekening?.nomorRekening || "—"
                    : item.rekening?.nomorRekeningMasked || "—"}
                </p>
              </div>
            </dl>

            {/* Akun EO yang sudah terbentuk di database */}
            {item.pengguna && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span>Akun Penyelenggara Aktif di Database</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-emerald-800/80">Nama Akun</p>
                    <p className="font-bold text-emerald-950">
                      {item.pengguna.nama}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-emerald-800/80">Email Login</p>
                    <p className="font-mono font-bold text-emerald-950 break-all">
                      {item.pengguna.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-emerald-800/80">
                      Peran &amp; Status
                    </p>
                    <p className="font-bold text-emerald-950">
                      {item.pengguna.peran} · {item.pengguna.status}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* KOLOM KANAN: PANEL KEPUTUSAN */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              Keputusan Verifikasi
            </h3>

            <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Dokumen terunggah</span>
                <span className="font-bold text-emerald-800 tabular-nums">
                  {item.uploadedDocsCount}/{item.requiredDocsCount} berkas
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Status saat ini</span>
                <span className="font-bold text-slate-900">
                  {statusMeta.label}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200/80 pt-2">
                <span className="text-slate-600">Diverifikasi oleh</span>
                <span className="font-bold text-slate-900">
                  {item.reviewedBy || "—"}
                </span>
              </div>
            </div>

            {isFinalized ? (
              <div className="space-y-3">
                <div
                  className={`rounded-2xl border p-4 text-xs space-y-2 ${
                    item.status === EO_APPLICATION_STATUS.DISETUJUI
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : "border-rose-200 bg-rose-50 text-rose-950"
                  }`}
                >
                  <p className="font-extrabold">
                    {item.status === EO_APPLICATION_STATUS.DISETUJUI
                      ? "Pengajuan telah disetujui"
                      : "Pengajuan telah ditolak"}
                  </p>
                  <p className="leading-relaxed">
                    {item.status === EO_APPLICATION_STATUS.DISETUJUI
                      ? `Penyelenggara "${item.organizationName}" dan akun ADMIN_EVENT (${item.email}) sudah aktif di sistem.`
                      : "Pengajuan ini telah ditolak oleh Super Admin."}
                  </p>
                  {item.catatan && (
                    <p className="rounded-xl border border-black/10 bg-white/70 px-3 py-2 text-[11px]">
                      <strong>Catatan:</strong> {item.catatan}
                    </p>
                  )}
                </div>

                {approvalResult && tempPassword && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs space-y-2.5">
                    <p className="font-extrabold text-amber-950">
                      Kata Sandi Sementara (Fallback Manual)
                    </p>
                    <p className="text-[11px] leading-relaxed text-amber-900">
                      Email otomatis tidak terkirim ({emailError || "layanan email belum aktif"}). Kirim kata sandi ini ke EO agar dapat login lalu menggantinya di Dashboard EO.
                    </p>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2">
                      <span className="font-mono text-xs font-black tracking-wider text-slate-900">
                        {showTempPassword ? tempPassword : "••••••••••••"}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setShowTempPassword((v) => !v)}
                          aria-label={
                            showTempPassword
                              ? "Sembunyikan kata sandi"
                              : "Tampilkan kata sandi"
                          }
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                        >
                          {showTempPassword ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              tempPassword,
                              "panel-pass",
                              "Kata sandi sementara"
                            )
                          }
                          aria-label="Salin kata sandi sementara"
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-brand-700 cursor-pointer"
                        >
                          {copiedField === "panel-pass" ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      fullWidth
                      rounded="xl"
                      onClick={() =>
                        handleCopyText(
                          buildEoCredentialsCopyText(item, {
                            temporaryPassword: tempPassword,
                          }),
                          "panel-all",
                          "Detail akun EO"
                        )
                      }
                      leftIcon={
                        copiedField === "panel-all" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )
                      }
                      className="bg-white hover:translate-y-0"
                    >
                      Salin Pesan Kredensial
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="decision-note"
                    className="block text-xs font-bold text-slate-700"
                  >
                    Catatan Keputusan
                  </label>
                  <textarea
                    id="decision-note"
                    rows={3}
                    disabled={actionBusy}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Opsional saat menyetujui; wajib diisi sebagai alasan apabila menolak pengajuan..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-500 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <Button
                    type="button"
                    fullWidth
                    rounded="xl"
                    isLoading={actionBusy}
                    disabled={actionBusy}
                    onClick={handleApproveApplication}
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    className="bg-emerald-600 text-white hover:bg-emerald-700 hover:translate-y-0"
                  >
                    Setujui &amp; Buat Akun EO
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    rounded="xl"
                    disabled={actionBusy}
                    onClick={handleRejectApplication}
                    leftIcon={<XCircle className="h-4 w-4" />}
                    className="border-rose-300 text-rose-700 hover:bg-rose-50 hover:text-rose-800 hover:translate-y-0"
                  >
                    Tolak Pengajuan
                  </Button>
                </div>
              </>
            )}
          </section>
        </aside>
      </div>

      {/* Modal Hasil Pembuatan Akun EO */}
      {credentialsModalOpen && approvalResult && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="eo-credentials-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setCredentialsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                  emailSent
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {emailSent ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0">
                <h3
                  id="eo-credentials-title"
                  className="text-base font-extrabold text-slate-900"
                >
                  {emailSent
                    ? "Akun EO Aktif & Email Terkirim!"
                    : "Akun EO Aktif (Kirim Kredensial Manual)"}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {emailSent
                    ? `Server telah membuat akun Penyelenggara dan mengirimkan nama akun beserta kata sandi sementara secara otomatis ke ${item.email}.`
                    : `Server berhasil membuat akun Penyelenggara, namun email otomatis gagal dikirim${emailError ? ` (${emailError})` : ""}. Kirim detail login berikut ke ${item.email}.`}
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Nama Akun
                  </p>
                  <p className="font-bold text-slate-900">
                    {approvalResult.akun?.nama || item.organizationName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      approvalResult.akun?.nama || item.organizationName,
                      "modal-name",
                      "Nama akun"
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {copiedField === "modal-name" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>Salin</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Email Login
                  </p>
                  <p className="font-mono font-bold text-slate-900 break-all">
                    {approvalResult.akun?.email || item.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      approvalResult.akun?.email || item.email,
                      "modal-email",
                      "Email login"
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {copiedField === "modal-email" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>Salin</span>
                </button>
              </div>

              {tempPassword && (
                <div className="flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Kata Sandi Sementara
                    </p>
                    <p className="font-mono text-sm font-black tracking-wider text-brand-800">
                      {showTempPassword ? tempPassword : "••••••••••••"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowTempPassword((v) => !v)}
                      aria-label={
                        showTempPassword
                          ? "Sembunyikan kata sandi"
                          : "Tampilkan kata sandi"
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      {showTempPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          tempPassword,
                          "modal-pass",
                          "Kata sandi sementara"
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {copiedField === "modal-pass" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>Salin</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                rounded="xl"
                onClick={() => setCredentialsModalOpen(false)}
              >
                Tutup
              </Button>
              {!emailSent && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                    onClick={() =>
                      handleCopyText(
                        buildEoCredentialsCopyText(item, {
                          temporaryPassword: tempPassword,
                        }),
                        "modal-all",
                        "Detail akun EO"
                      )
                    }
                    leftIcon={
                      copiedField === "modal-all" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    Salin Semua
                  </Button>
                  <a
                    href={buildEoApprovalMailto(item, {
                      temporaryPassword: tempPassword,
                    })}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
                  >
                    <Mail className="h-4 w-4" />
                    <span>Kirim via Email</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Pratinjau Dokumen Asli dari Backend */}
      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
