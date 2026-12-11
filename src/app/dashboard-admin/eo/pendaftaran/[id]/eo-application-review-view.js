"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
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
  Lock,
  Mail,
  MessageSquarePlus,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Unlock,
  UserCheck,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/table";
import DocumentPreviewModal from "@/components/eo/document-preview-modal";
import notify from "@/lib/sweetalert";
import { getSessionSnapshot, subscribeSession } from "@/lib/session";
import {
  EO_APPLICATION_STATUS,
  EO_APPLICATION_STATUS_META,
  EO_JENIS_LABELS,
  EO_REVIEW_TARGET_BUSINESS_DAYS,
} from "@/constants/eo-applications";
import {
  addEoApplicationNote,
  approveEoApplication,
  buildEoApprovalMailto,
  buildEoCredentialsCopyText,
  claimEoApplicationReview,
  getEoApplicationById,
  regenerateEoTemporaryPassword,
  rejectEoApplication,
  releaseEoApplicationReview,
  requestEoApplicationRevision,
  reviewEoApplicationDocument,
} from "@/features/organizers/api";
import { markSidebarTaskCompletedMock } from "@/features/admin/api";
import { refreshSidebarCounts } from "@/features/admin/sidebar-counts-context";

const getServerSession = () => null;

const DOC_STATUS_META = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu verifikasi", tone: "warning" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  BELUM_DIUNGGAH: { label: "Belum diunggah", tone: "neutral" },
};

const NOTE_TYPE_LABEL = {
  REVISI: "Permintaan perbaikan",
  TOLAK: "Penolakan",
  SETUJU: "Persetujuan",
  CATATAN: "Catatan internal",
};

export default function EoApplicationReviewView({ id }) {
  const searchParams = useSearchParams();
  const returnQuery = searchParams.get("returnQuery") || "";
  const backHref = returnQuery
    ? `/dashboard-admin/eo/pendaftaran?${returnQuery}`
    : "/dashboard-admin/eo/pendaftaran";

  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSession
  );
  const currentAdminName = session?.name || "Super Administrator";

  const [loadedState, setLoadedState] = useState({ id: null, item: null });

  const [previewDoc, setPreviewDoc] = useState(null);
  const [rejectingDoc, setRejectingDoc] = useState(null);
  const [docRejectReason, setDocRejectReason] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [newInternalNote, setNewInternalNote] = useState("");
  const [revealBankNumber, setRevealBankNumber] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [credentialsModalOpen, setCredentialsModalOpen] = useState(false);
  const [showTempPassword, setShowTempPassword] = useState(false);
  const [copiedField, setCopiedField] = useState("");

  const loading = loadedState.id !== id;
  const item = loadedState.id === id ? loadedState.item : null;
  const notFound = !loading && !item;
  const setItem = (updated) => setLoadedState({ id, item: updated });

  useEffect(() => {
    let active = true;
    getEoApplicationById(id)
      .then((found) => {
        if (!active) return;
        setLoadedState({ id, item: found || null });
      })
      .catch(() => {
        if (!active) return;
        setLoadedState({ id, item: null });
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
          tidak tersedia atau sudah dihapus.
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
    EO_APPLICATION_STATUS_META.MENUNGGU_TINJAUAN;
  const jenisLabel = EO_JENIS_LABELS[item.jenis] || item.jenis;

  const isLockedByOther =
    Boolean(item.activeLock) && item.activeLock.adminName !== currentAdminName;
  const isLockedByMe =
    Boolean(item.activeLock) && item.activeLock.adminName === currentAdminName;
  const isFinalized =
    item.status === EO_APPLICATION_STATUS.DISETUJUI ||
    item.status === EO_APPLICATION_STATUS.DITOLAK;
  const canTakeAction = !isLockedByOther && !isFinalized;

  const uploadedDocs = item.documents.filter(
    (d) => d.file && d.status !== "BELUM_DIUNGGAH"
  );
  const verifiedDocs = item.documents.filter(
    (d) => d.status === "TERVERIFIKASI"
  );
  const rejectedDocs = item.documents.filter((d) => d.status === "DITOLAK");
  const allRequiredUploaded = uploadedDocs.length >= item.requiredDocsCount;

  const handleClaimOrTakeover = async () => {
    if (isLockedByOther) {
      const ok = await notify.confirm({
        title: "Ambil Alih Tugas Tinjauan?",
        text: `Pengajuan ini sedang dikunci oleh ${item.activeLock.adminName} (${item.activeLock.sinceLabel}). Yakin ingin mengambil alih tinjauan?`,
        confirmText: "Ya, Ambil Alih",
        cancelText: "Batal",
      });
      if (!ok) return;
    }
    setActionBusy(true);
    try {
      const updated = await claimEoApplicationReview(item.id, currentAdminName);
      setItem(updated);
      notify.toast(`Tugas tinjauan "${item.organizationName}" diambil alih.`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleReleaseTask = async () => {
    setActionBusy(true);
    try {
      const updated = await releaseEoApplicationReview(item.id);
      setItem(updated);
      notify.toast("Kunci tugas tinjauan dilepaskan.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleApproveDoc = async (doc) => {
    setActionBusy(true);
    try {
      const updated = await reviewEoApplicationDocument(item.id, doc.id, {
        status: "TERVERIFIKASI",
        reviewerName: currentAdminName,
      });
      setItem(updated);
      if (previewDoc?.id === doc.id) {
        setPreviewDoc(updated.documents.find((d) => d.id === doc.id) || null);
      }
      notify.success(`Berkas "${doc.label}" disetujui.`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmRejectDoc = async (e) => {
    e.preventDefault();
    if (!rejectingDoc) return;
    const reason = docRejectReason.trim();
    if (!reason) {
      notify.error("Masukkan alasan penolakan berkas terlebih dahulu.");
      return;
    }
    setActionBusy(true);
    try {
      const updated = await reviewEoApplicationDocument(
        item.id,
        rejectingDoc.id,
        {
          status: "DITOLAK",
          rejectReason: reason,
          reviewerName: currentAdminName,
        }
      );
      setItem(updated);
      if (previewDoc?.id === rejectingDoc.id) {
        setPreviewDoc(
          updated.documents.find((d) => d.id === rejectingDoc.id) || null
        );
      }
      setRejectingDoc(null);
      setDocRejectReason("");
      notify.warning(`Berkas "${rejectingDoc.label}" ditolak.`);
    } finally {
      setActionBusy(false);
    }
  };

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

  const handleRegenerateTempPassword = async () => {
    const ok = await notify.confirm({
      title: "Buat Ulang Kata Sandi Sementara?",
      text: `Kata sandi lama untuk akun "${item.organizationName}" (${item.email}) akan diganti dengan kata sandi sementara baru.`,
      confirmText: "Ya, Buat Ulang",
      cancelText: "Batal",
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const updated = await regenerateEoTemporaryPassword(item.id, {
        reviewerName: currentAdminName,
      });
      setItem(updated);
      setShowTempPassword(true);
      setCredentialsModalOpen(true);
      notify.success("Kata sandi sementara baru berhasil dibuat.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleApproveApplication = async () => {
    const ok = await notify.confirm({
      title: "Setujui Pengajuan & Aktifkan Akun EO?",
      text: `Seluruh berkas "${item.organizationName}" akan dinyatakan terverifikasi, akun Penyelenggara dibuat dengan email ${item.email}, dan kata sandi sementara akan disiapkan untuk dikirim ke email pendaftar.`,
      confirmText: "Ya, Setujui & Aktifkan",
      cancelText: "Batal",
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const wasWaiting =
        item.status === EO_APPLICATION_STATUS.MENUNGGU_TINJAUAN;
      const updated = await approveEoApplication(item.id, {
        note: decisionNote,
        reviewerName: currentAdminName,
      });
      if (wasWaiting) {
        markSidebarTaskCompletedMock("eoPendaftaran", {
          wasOverdue: item.isOverdue,
        });
        refreshSidebarCounts();
      }
      setItem(updated);
      setDecisionNote("");
      setShowTempPassword(true);
      setCredentialsModalOpen(true);
      notify.success(
        `Pengajuan "${item.organizationName}" disetujui! Kredensial akun EO siap dikirim ke ${item.email}.`
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleRequestRevision = async () => {
    const cleanNote = decisionNote.trim();
    if (!cleanNote) {
      notify.error(
        "Isi catatan perbaikan terlebih dahulu agar pendaftar mengetahui berkas atau data yang perlu dilengkapi."
      );
      return;
    }
    const ok = await notify.confirm({
      title: "Kirim Permintaan Perbaikan?",
      text: `Status "${item.organizationName}" akan diubah menjadi "Menunggu EO" beserta catatan perbaikan Anda.`,
      confirmText: "Ya, Minta Perbaikan",
      cancelText: "Batal",
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const wasWaiting =
        item.status === EO_APPLICATION_STATUS.MENUNGGU_TINJAUAN;
      const updated = await requestEoApplicationRevision(item.id, {
        note: cleanNote,
        reviewerName: currentAdminName,
      });
      if (wasWaiting) {
        markSidebarTaskCompletedMock("eoPendaftaran", {
          wasOverdue: item.isOverdue,
        });
        refreshSidebarCounts();
      }
      setItem(updated);
      setDecisionNote("");
      notify.warning(
        `Permintaan perbaikan dikirim. Status kini "Menunggu EO".`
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
      text: `Pengajuan "${item.organizationName}" akan ditolak secara permanen dengan alasan yang Anda tuliskan.`,
      confirmText: "Ya, Tolak Pengajuan",
      cancelText: "Batal",
      danger: true,
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const wasWaiting =
        item.status === EO_APPLICATION_STATUS.MENUNGGU_TINJAUAN;
      const updated = await rejectEoApplication(item.id, {
        note: cleanNote,
        reviewerName: currentAdminName,
      });
      if (wasWaiting) {
        markSidebarTaskCompletedMock("eoPendaftaran", {
          wasOverdue: item.isOverdue,
        });
        refreshSidebarCounts();
      }
      setItem(updated);
      setDecisionNote("");
      notify.warning(`Pengajuan "${item.organizationName}" ditolak.`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveInternalNote = async (e) => {
    e.preventDefault();
    const cleanText = newInternalNote.trim();
    if (!cleanText) {
      notify.error("Tulis catatan internal terlebih dahulu.");
      return;
    }
    setActionBusy(true);
    try {
      const updated = await addEoApplicationNote(item.id, {
        text: cleanText,
        author: currentAdminName,
      });
      setItem(updated);
      setNewInternalNote("");
      notify.toast("Catatan internal tersimpan.");
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Baris Kembali & Aksi Penguncian Tugas */}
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

        {!isFinalized && (
          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            {isLockedByMe ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-bold text-brand-800">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Sedang Anda tinjau</span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  rounded="xl"
                  disabled={actionBusy}
                  onClick={handleReleaseTask}
                  leftIcon={<Unlock className="h-3.5 w-3.5" />}
                  className="hover:translate-y-0"
                >
                  Lepas Tugas
                </Button>
              </>
            ) : isLockedByOther ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                disabled={actionBusy}
                onClick={handleClaimOrTakeover}
                leftIcon={<Unlock className="h-3.5 w-3.5" />}
                className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 hover:translate-y-0"
              >
                Ambil Alih Tinjauan
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                disabled={actionBusy}
                onClick={handleClaimOrTakeover}
                leftIcon={<Lock className="h-3.5 w-3.5" />}
                className="hover:translate-y-0"
              >
                Ambil Tugas Tinjauan
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Ringkasan Header Pengajuan */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                {item.id}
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
              {jenisLabel} · {item.category} · {item.city} · Diajukan{" "}
              <strong className="text-slate-800">{item.submittedDateLabel}</strong>{" "}
              ({item.submittedRelativeLabel})
            </p>
          </div>

          {item.status === EO_APPLICATION_STATUS.DISETUJUI && item.email && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={() => setCredentialsModalOpen(true)}
                leftIcon={<KeyRound className="h-4 w-4" />}
                className="hover:translate-y-0"
              >
                Lihat Akun &amp; Sandi
              </Button>
              <a
                href={buildEoApprovalMailto(item)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
              >
                <Mail className="h-4 w-4" />
                <span>Kirim Akun EO via Email</span>
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Banner Peringatan Penguncian Admin Lain */}
      {isLockedByOther && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-extrabold">
              Sedang ditinjau oleh {item.activeLock.adminName} (
              {item.activeLock.sinceLabel})
            </p>
            <p className="mt-0.5 text-amber-900">
              Aksi persetujuan, permintaan perbaikan, dan penolakan dinonaktifkan
              untuk mencegah keputusan ganda. Gunakan tombol{" "}
              <strong>Ambil Alih Tinjauan</strong> di atas bila diperlukan.
            </p>
          </div>
        </div>
      )}

      {/* Banner Peringatan Duplikat */}
      {item.duplicateWarning && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-extrabold">Peringatan Kemungkinan Duplikat</p>
            <p className="mt-0.5 text-amber-900">{item.duplicateWarning}</p>
          </div>
        </div>
      )}

      {/* GRID 2 KOLOM: KIRI DOKUMEN & PROFIL, KANAN PANEL KEPUTUSAN */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* KOLOM KIRI */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. CHECKLIST & TINJAUAN DOKUMEN */}
          <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  1. Dokumen Legalitas &amp; Identitas
                </h3>
                <p className="text-xs text-slate-600">
                  Periksa kesesuaian nama PIC, organisasi, dan masa berlaku tiap
                  berkas sebelum menyetujui pengajuan.
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tabular-nums ${
                  allRequiredUploaded
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                {allRequiredUploaded ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
                <span>
                  {uploadedDocs.length}/{item.requiredDocsCount} terunggah ·{" "}
                  {verifiedDocs.length} terverifikasi
                </span>
              </span>
            </div>

            <div className="space-y-3">
              {item.documents.map((doc) => {
                const docMeta =
                  DOC_STATUS_META[doc.status] ||
                  DOC_STATUS_META.MENUNGGU_VERIFIKASI;
                const hasFile =
                  Boolean(doc.file) && doc.status !== "BELUM_DIUNGGAH";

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
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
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
                          <p className="mt-1 truncate font-mono text-[11px] text-slate-700">
                            {hasFile
                              ? `${doc.file}${doc.sizeLabel ? ` · ${doc.sizeLabel}` : ""}`
                              : "Pendaftar belum mengunggah berkas ini."}
                          </p>
                        </div>
                      </div>

                      {hasFile && (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            rounded="lg"
                            onClick={() => setPreviewDoc(doc)}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                            className="h-8 px-2.5 text-xs hover:translate-y-0"
                          >
                            Pratinjau
                          </Button>

                          {canTakeAction && doc.status !== "TERVERIFIKASI" && (
                            <Button
                              type="button"
                              size="sm"
                              rounded="lg"
                              disabled={actionBusy}
                              onClick={() => handleApproveDoc(doc)}
                              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                              className="h-8 bg-emerald-600 px-2.5 text-xs text-white hover:bg-emerald-700 hover:translate-y-0"
                            >
                              Setujui
                            </Button>
                          )}

                          {canTakeAction && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              rounded="lg"
                              disabled={actionBusy}
                              onClick={() => {
                                setRejectingDoc(doc);
                                setDocRejectReason(doc.rejectReason || "");
                              }}
                              leftIcon={<XCircle className="h-3.5 w-3.5" />}
                              className="h-8 border-rose-200 px-2.5 text-xs text-rose-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 hover:translate-y-0"
                            >
                              Tolak
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    {doc.rejectReason && (
                      <p className="mt-2.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs text-rose-800">
                        <strong>Alasan ditolak:</strong> {doc.rejectReason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. PROFIL ORGANISASI & DATA PIC PRIVAT */}
          <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Building2 className="h-4 w-4 text-brand-700" />
              <h3 className="text-base font-extrabold text-slate-900">
                2. Profil Organisasi &amp; Data Penanggung Jawab (PIC)
              </h3>
            </div>

            <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-slate-600">
                  Nama Organisasi / EO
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
                  {jenisLabel} · {item.category}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">Kota Domisili</dt>
                <dd className="mt-0.5 font-bold text-slate-900">{item.city}</dd>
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
                      <span className="truncate max-w-64">{item.portfolio}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ) : (
                    <span className="font-normal text-slate-600">
                      Tidak dilampirkan
                    </span>
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-slate-600">
                  Deskripsi Organisasi &amp; Rencana Event
                </dt>
                <dd className="mt-1 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 leading-relaxed text-slate-800">
                  {item.description}
                </dd>
              </div>
            </dl>

            {/* Kontak Privat PIC */}
            <div className="rounded-2xl border border-brand-200/70 bg-brand-50/50 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-brand-900">
                  Kontak Penanggung Jawab (PIC)
                </p>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-700" />
                  <span>Privat · Khusus Verifikasi Admin</span>
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <div>
                  <p className="text-slate-600">Nama PIC</p>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {item.picName}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">Email Penerima Akun</p>
                  <p className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900 break-all">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-brand-700" />
                    <span>{item.email || "—"}</span>
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">Nomor WhatsApp</p>
                  <p className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    <span>{item.phone || "—"}</span>
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 3. REKENING BANK PENCAIRAN */}
          <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Landmark className="h-4 w-4 text-brand-700" />
                <h3 className="text-base font-extrabold text-slate-900">
                  3. Rekening Bank Pencairan Dana
                </h3>
              </div>
              <StatusBadge
                label={
                  item.rekening?.status === "TERVERIFIKASI"
                    ? "Terverifikasi"
                    : "Menunggu verifikasi"
                }
                tone={
                  item.rekening?.status === "TERVERIFIKASI"
                    ? "success"
                    : "warning"
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
              <div>
                <p className="font-semibold text-slate-600">Nama Bank</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {item.rekening?.namaBank || "—"}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-600">Nomor Rekening</p>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-900">
                    {revealBankNumber && item.rekening?.nomorRekening
                      ? item.rekening.nomorRekening
                      : item.rekening?.nomorRekeningMasked || "—"}
                  </span>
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
              </div>
              <div>
                <p className="font-semibold text-slate-600">
                  Nama Pemilik Rekening
                </p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {item.rekening?.namaPemilik || "—"}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* KOLOM KANAN: PANEL KEPUTUSAN & RIWAYAT CATATAN */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          {/* Panel Keputusan */}
          <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              Keputusan Tinjauan
            </h3>

            {/* Ringkasan Kesiapan */}
            <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Kelengkapan dokumen</span>
                <span
                  className={`font-bold tabular-nums ${
                    allRequiredUploaded ? "text-emerald-800" : "text-amber-800"
                  }`}
                >
                  {uploadedDocs.length}/{item.requiredDocsCount} wajib
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Berkas disetujui</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {verifiedDocs.length}/{item.documents.length}
                </span>
              </div>
              {rejectedDocs.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-rose-700 font-semibold">
                    Berkas ditolak
                  </span>
                  <span className="font-bold text-rose-700 tabular-nums">
                    {rejectedDocs.length} berkas
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-slate-200/80 pt-2">
                <span className="text-slate-600">Ditinjau oleh</span>
                <span className="font-bold text-slate-900">
                  {item.reviewedBy || item.activeLock?.adminName || "—"}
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
                      ? `Akun EO untuk ${item.organizationName} sudah aktif. Kirim nama akun, email login, dan kata sandi sementara ke ${item.email} agar EO dapat masuk lalu mengubah kata sandi sendiri di Dashboard EO.`
                      : "Keputusan penolakan telah dicatat pada log audit."}
                  </p>
                </div>

                {item.status === EO_APPLICATION_STATUS.DISETUJUI && item.email && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900">
                        <KeyRound className="h-3.5 w-3.5 text-brand-700" />
                        <span>Akses Akun EO</span>
                      </span>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleRegenerateTempPassword}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Buat ulang sandi</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 rounded-xl border border-slate-200/80 bg-white p-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Nama Akun
                        </p>
                        <p className="font-bold text-slate-900">
                          {item.provisionedAccount?.accountName ||
                            item.organizationName}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Email Login
                        </p>
                        <p className="font-mono text-[11px] font-bold text-slate-900 break-all">
                          {item.email}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Kata Sandi Sementara
                        </p>
                        {item.provisionedAccount?.passwordChangedByEo ? (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            Sudah diubah sendiri oleh EO.
                          </p>
                        ) : item.provisionedAccount?.temporaryPassword ? (
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-extrabold tracking-wider text-slate-900">
                              {showTempPassword
                                ? item.provisionedAccount.temporaryPassword
                                : "••••••••••••"}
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
                                className="rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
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
                                    item.provisionedAccount.temporaryPassword,
                                    "panel-pass",
                                    "Kata sandi sementara"
                                  )
                                }
                                aria-label="Salin kata sandi sementara"
                                className="rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-brand-700 cursor-pointer"
                              >
                                {copiedField === "panel-pass" ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500">
                            Klik &ldquo;Buat ulang sandi&rdquo; untuk membuat kata
                            sandi sementara baru.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      <a
                        href={buildEoApprovalMailto(item)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Kirim Nama Akun &amp; Sandi via Email</span>
                      </a>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        fullWidth
                        rounded="xl"
                        onClick={() =>
                          handleCopyText(
                            buildEoCredentialsCopyText(item),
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
                        className="hover:translate-y-0"
                      >
                        Salin Pesan Kredensial
                      </Button>
                    </div>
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
                    Catatan Keputusan / Instruksi Perbaikan
                  </label>
                  <textarea
                    id="decision-note"
                    rows={3}
                    disabled={!canTakeAction || actionBusy}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Wajib diisi saat meminta perbaikan atau menolak pengajuan..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-500 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <Button
                    type="button"
                    fullWidth
                    rounded="xl"
                    disabled={!canTakeAction || actionBusy}
                    onClick={handleApproveApplication}
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    className="bg-emerald-600 text-white hover:bg-emerald-700 hover:translate-y-0"
                  >
                    Setujui &amp; Aktifkan Akun EO
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    rounded="xl"
                    disabled={!canTakeAction || actionBusy}
                    onClick={handleRequestRevision}
                    leftIcon={<RotateCcw className="h-4 w-4" />}
                    className="border-brand-300 text-brand-800 hover:bg-brand-50 hover:translate-y-0"
                  >
                    Minta Perbaikan (Menunggu EO)
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    rounded="xl"
                    disabled={!canTakeAction || actionBusy}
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

          {/* Riwayat Catatan Admin */}
          <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              Catatan &amp; Riwayat Tinjauan
            </h3>

            {item.notesHistory && item.notesHistory.length > 0 ? (
              <div className="space-y-2.5">
                {item.notesHistory.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {note.author}
                      </span>
                      <span className="text-[11px] text-slate-600">
                        {note.date}
                      </span>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-700">
                      {NOTE_TYPE_LABEL[note.type] || "Catatan"}
                    </p>
                    <p className="leading-relaxed text-slate-700">
                      {note.text}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-600">
                Belum ada catatan tinjauan untuk pengajuan ini.
              </p>
            )}

            <form
              onSubmit={handleSaveInternalNote}
              className="space-y-2 border-t border-slate-100 pt-3"
            >
              <label
                htmlFor="internal-note-input"
                className="block text-xs font-bold text-slate-700"
              >
                Tambah Catatan Internal
              </label>
              <textarea
                id="internal-note-input"
                rows={2}
                value={newInternalNote}
                onChange={(e) => setNewInternalNote(e.target.value)}
                placeholder="Catatan singkat untuk tim admin lainnya..."
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-500 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
              <Button
                type="submit"
                variant="outline"
                size="sm"
                rounded="xl"
                disabled={actionBusy}
                leftIcon={<MessageSquarePlus className="h-3.5 w-3.5" />}
                className="hover:translate-y-0"
              >
                Simpan Catatan
              </Button>
            </form>
          </section>
        </aside>
      </div>

      {/* Modal Kredensial Akun EO Setelah Persetujuan */}
      {credentialsModalOpen &&
        item.status === EO_APPLICATION_STATUS.DISETUJUI && (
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
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <KeyRound className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="eo-credentials-title"
                    className="text-base font-extrabold text-slate-900"
                  >
                    Akun Penyelenggara (EO) Siap Dikirim
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Kirim informasi nama akun, email login, dan kata sandi
                    sementara berikut ke <strong>{item.email}</strong>. EO dapat
                    langsung masuk dan mengganti kata sandi sendiri di Dashboard
                    EO.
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
                      {item.provisionedAccount?.accountName ||
                        item.organizationName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        item.provisionedAccount?.accountName ||
                          item.organizationName,
                        "modal-name",
                        "Nama akun"
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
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
                      {item.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(item.email, "modal-email", "Email login")
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
                  >
                    {copiedField === "modal-email" ? (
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
                      Kata Sandi Sementara
                    </p>
                    {item.provisionedAccount?.passwordChangedByEo ? (
                      <p className="font-semibold text-emerald-700">
                        EO telah mengubah kata sandinya sendiri.
                      </p>
                    ) : item.provisionedAccount?.temporaryPassword ? (
                      <p className="font-mono text-sm font-black tracking-wider text-brand-800">
                        {showTempPassword
                          ? item.provisionedAccount.temporaryPassword
                          : "••••••••••••"}
                      </p>
                    ) : (
                      <p className="text-slate-500">
                        Belum tersedia. Klik &ldquo;Buat Ulang Sandi&rdquo;.
                      </p>
                    )}
                  </div>
                  {item.provisionedAccount?.temporaryPassword &&
                    !item.provisionedAccount?.passwordChangedByEo && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowTempPassword((v) => !v)}
                          aria-label={
                            showTempPassword
                              ? "Sembunyikan kata sandi"
                              : "Tampilkan kata sandi"
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 cursor-pointer"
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
                              item.provisionedAccount.temporaryPassword,
                              "modal-pass",
                              "Kata sandi sementara"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
                        >
                          {copiedField === "modal-pass" ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>Salin</span>
                        </button>
                      </div>
                    )}
                </div>
              </div>

              <p className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-900">
                Saat backend email aktif, sistem otomatis mengirim email berisi
                nama akun dan kata sandi sementara ini. Anda juga bisa langsung
                membuka draft email atau menyalin pesan kredensial di bawah.
              </p>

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
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                    onClick={() =>
                      handleCopyText(
                        buildEoCredentialsCopyText(item),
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
                    href={buildEoApprovalMailto(item)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
                  >
                    <Mail className="h-4 w-4" />
                    <span>Kirim via Email</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

      {/* Modal Pratinjau Dokumen */}
      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        document={previewDoc}
        organizationName={item.organizationName}
        picName={item.picName}
        canReview={canTakeAction}
        onClose={() => setPreviewDoc(null)}
        onApprove={handleApproveDoc}
        onReject={(doc) => {
          setRejectingDoc(doc);
          setDocRejectReason(doc.rejectReason || "");
        }}
      />

      {/* Modal Alasan Tolak Per Berkas */}
      {rejectingDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-doc-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setRejectingDoc(null)}
        >
          <form
            onSubmit={handleConfirmRejectDoc}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div>
              <h3
                id="reject-doc-title"
                className="text-base font-extrabold text-slate-900"
              >
                Tolak Berkas: {rejectingDoc.label}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Tuliskan alasan penolakan yang jelas agar pendaftar dapat
                mengunggah ulang dokumen yang sesuai.
              </p>
            </div>
            <textarea
              rows={3}
              required
              value={docRejectReason}
              onChange={(e) => setDocRejectReason(e.target.value)}
              placeholder="Contoh: Foto KTP buram atau terpotong di bagian NIK."
              className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900 placeholder:text-slate-500 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={() => setRejectingDoc(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                rounded="xl"
                disabled={actionBusy}
              >
                Simpan Penolakan
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
