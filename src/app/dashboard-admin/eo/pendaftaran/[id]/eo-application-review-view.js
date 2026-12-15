"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  ExternalLink,
  FileText,
  Mail,
  Phone,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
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
  EO_DECISION_REASON_OPTIONS,
  EO_JENIS_LABELS,
  EO_REVIEW_TARGET_BUSINESS_DAYS,
  EO_REVOKE_REASON_OPTIONS,
} from "@/constants/eo-applications";
import {
  approveEoApplication,
  getEoApplicationById,
  rejectEoApplication,
  requestEoApplicationRevision,
  resendEoActivationInvite,
  revokeEoApproval,
  verifyAdminReauthStep,
} from "@/features/organizers/api";
import { refreshSidebarCounts } from "@/features/admin/sidebar-counts-context";
import EoActivationInvitePanel from "./eo-activation-invite-panel";
import EoBankAccountCard from "./eo-bank-account-card";
import EoDecisionReasonModal from "./eo-decision-reason-modal";

const getServerSession = () => null;

const DOC_STATUS_META = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu", tone: "warning" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  BELUM_DIUNGGAH: { label: "Belum diunggah", tone: "neutral" },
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
  const currentReviewerName = session?.name || "Admin";

  const [loadedState, setLoadedState] = useState({
    id: null,
    item: null,
    error: "",
  });
  const [previewDoc, setPreviewDoc] = useState(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [busyAction, setBusyAction] = useState(null);
  const busyRef = useRef(false);

  // Modal alasan terstruktur untuk "revision" | "reject" | "revoke"
  const [reasonModalMode, setReasonModalMode] = useState(null);

  // Undangan aktivasi in-memory dari respons persetujuan / kirim ulang saat ini.
  // Tidak pernah disimpan di localStorage, sessionStorage, atau URL.
  const [activationInvite, setActivationInvite] = useState(null);

  const actionBusy = Boolean(busyAction);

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
        setActivationInvite(null);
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
          Data pengajuan dengan nomor <strong className="font-mono">#{id}</strong>{" "}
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
    EO_APPLICATION_STATUS_META.MENUNGGU;
  const isFinalized =
    item.status === EO_APPLICATION_STATUS.DISETUJUI ||
    item.status === EO_APPLICATION_STATUS.DITOLAK ||
    item.status === EO_APPLICATION_STATUS.MENUNGGU_EO ||
    item.status === EO_APPLICATION_STATUS.DICABUT;

  // Validasi prasyarat sebelum menyetujui pengajuan
  const missingRequirements = [];
  if (
    item.requiredDocsCount > 0 &&
    item.uploadedDocsCount < item.requiredDocsCount
  ) {
    missingRequirements.push(
      `Dokumen wajib belum lengkap terunggah (${item.uploadedDocsCount}/${item.requiredDocsCount} berkas).`
    );
  }
  if (!String(item.email || "").trim()) {
    missingRequirements.push(
      "Alamat email pendaftar belum tersedia untuk pengiriman undangan aktivasi."
    );
  }
  const canApprove = missingRequirements.length === 0;

  const handleResendInvite = async () => {
    if (busyRef.current) return;
    const ok = await notify.confirm({
      title: "Kirim Ulang Undangan Aktivasi?",
      text: `Undangan aktivasi baru akan dikirim ke ${item.email}. Tautan lama akan langsung tidak berlaku dan tautan baru berlaku 72 jam.`,
      confirmText: "Ya, Kirim Ulang",
      cancelText: "Batal",
    });
    if (!ok) return;

    const reauthOk = await verifyAdminReauthStep({
      confirmFn: notify.confirm,
      actionLabel: "Kirim ulang undangan aktivasi",
    });
    if (!reauthOk) return;

    busyRef.current = true;
    setBusyAction("resend");
    try {
      const res = await resendEoActivationInvite(item.id, {
        email: item.email,
      });
      setActivationInvite(res.activationInvite);
      notify.toast("Undangan aktivasi baru telah diproses.");
    } catch (err) {
      notify.error(err?.message || "Gagal mengirim ulang undangan aktivasi.");
    } finally {
      busyRef.current = false;
      setBusyAction(null);
    }
  };

  const handleApproveApplication = async () => {
    if (busyRef.current || !canApprove) return;
    const ok = await notify.confirm({
      title: "Setujui Pengajuan Penyelenggara?",
      text: `Akun untuk '${item.organizationName}' akan dibuat dan undangan aktivasi dikirim ke ${item.email}. Tautan berlaku 72 jam.`,
      confirmText: "Ya, Setujui",
      cancelText: "Batal",
    });
    if (!ok) return;

    const reauthOk = await verifyAdminReauthStep({
      confirmFn: notify.confirm,
      actionLabel: `Setujui pengajuan '${item.organizationName}'`,
    });
    if (!reauthOk) return;

    busyRef.current = true;
    setBusyAction("approve");
    try {
      const res = await approveEoApplication(item.id, {
        note: decisionNote,
        reviewerName: currentReviewerName,
      });
      setLoadedState({ id, item: res.item, error: "" });
      setActivationInvite(res.activationInvite);
      setDecisionNote("");
      refreshSidebarCounts();
      notify.toast("Pengajuan disetujui.");
    } catch (err) {
      notify.error(err?.message || "Gagal menyetujui pengajuan penyelenggara.");
    } finally {
      busyRef.current = false;
      setBusyAction(null);
    }
  };

  const handleStructuredReasonSubmit = async ({ reasonLabel, note }) => {
    if (busyRef.current || !reasonModalMode) return;
    const mode = reasonModalMode;

    if (mode === "revision") {
      const ok = await notify.confirm({
        title: "Kirim Permintaan Perbaikan?",
        text: `Status pengajuan '${item.organizationName}' akan diubah menjadi Menunggu perbaikan EO dan pendaftar diminta melengkapi data/dokumen sesuai alasan Anda.`,
        confirmText: "Ya, Minta Perbaikan",
        cancelText: "Batal",
      });
      if (!ok) return;

      const reauthOk = await verifyAdminReauthStep({
        confirmFn: notify.confirm,
        actionLabel: `Minta perbaikan '${item.organizationName}'`,
      });
      if (!reauthOk) return;

      busyRef.current = true;
      setBusyAction("revision");
      try {
        const res = await requestEoApplicationRevision(item.id, {
          reasonLabel,
          note,
        });
        setLoadedState((prev) => ({
          ...prev,
          item:
            res.item ||
            (prev.item
              ? {
                  ...prev.item,
                  status: res.status,
                  catatan: res.catatan,
                  reviewedBy: res.reviewedBy,
                  decidedAtLabel: res.decidedAtLabel,
                }
              : prev.item),
        }));
        setReasonModalMode(null);
        refreshSidebarCounts();
        notify.toast("Permintaan perbaikan dikirim.");
      } catch (err) {
        notify.error(err?.message || "Gagal mengirim permintaan perbaikan.");
      } finally {
        busyRef.current = false;
        setBusyAction(null);
      }
      return;
    }

    if (mode === "reject") {
      const ok = await notify.confirm({
        title: "Tolak Pengajuan Penyelenggara?",
        text: `Pengajuan '${item.organizationName}' akan ditolak secara permanen dan pendaftar tidak akan dibuatkan akun penyelenggara.`,
        confirmText: "Ya, Tolak Pengajuan",
        cancelText: "Batal",
        danger: true,
      });
      if (!ok) return;

      const reauthOk = await verifyAdminReauthStep({
        confirmFn: notify.confirm,
        actionLabel: `Tolak pengajuan '${item.organizationName}'`,
      });
      if (!reauthOk) return;

      busyRef.current = true;
      setBusyAction("reject");
      try {
        const res = await rejectEoApplication(item.id, {
          reasonLabel,
          note,
          reviewerName: currentReviewerName,
        });
        setLoadedState({ id, item: res.item, error: "" });
        setReasonModalMode(null);
        refreshSidebarCounts();
        notify.toast("Pengajuan telah ditolak.");
      } catch (err) {
        notify.error(err?.message || "Gagal menolak pengajuan penyelenggara.");
      } finally {
        busyRef.current = false;
        setBusyAction(null);
      }
      return;
    }

    if (mode === "revoke") {
      const ok = await notify.confirm({
        title: "Cabut Persetujuan Penyelenggara?",
        text: `Tindakan berbahaya. Persetujuan untuk '${item.organizationName}' akan dicabut, undangan aktivasi dibatalkan, dan akses akun penyelenggara dinonaktifkan.`,
        confirmText: "Ya, Cabut Persetujuan",
        cancelText: "Batal",
        danger: true,
      });
      if (!ok) return;

      const reauthOk = await verifyAdminReauthStep({
        confirmFn: notify.confirm,
        actionLabel: `Cabut persetujuan '${item.organizationName}'`,
      });
      if (!reauthOk) return;

      busyRef.current = true;
      setBusyAction("revoke");
      try {
        const res = await revokeEoApproval(item.id, {
          reasonLabel,
          note,
        });
        setActivationInvite(null);
        setLoadedState((prev) => ({
          ...prev,
          item:
            res.item ||
            (prev.item
              ? {
                  ...prev.item,
                  status: res.status,
                  catatan: res.catatan,
                  reviewedBy: res.reviewedBy,
                  decidedAtLabel: res.decidedAtLabel,
                  activationStatus: null,
                }
              : prev.item),
        }));
        setReasonModalMode(null);
        refreshSidebarCounts();
        notify.toast("Persetujuan penyelenggara dicabut.");
      } catch (err) {
        notify.error(err?.message || "Gagal mencabut persetujuan.");
      } finally {
        busyRef.current = false;
        setBusyAction(null);
      }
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
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-700">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs sm:text-sm font-bold text-slate-900">
                              {doc.label}
                            </p>
                            <StatusBadge
                              label={docMeta.label}
                              tone={docMeta.tone}
                            />
                          </div>
                          <p className="text-xs text-slate-600">{doc.hint}</p>
                          <p className="text-[11px] font-medium text-slate-500">
                            {doc.verifiedBy && doc.verifiedAtLabel
                              ? `oleh ${doc.verifiedBy}, ${doc.verifiedAtLabel}`
                              : "Belum diperiksa oleh admin"}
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

                    {doc.status === "DITOLAK" && doc.rejectReason && (
                      <div className="mt-3 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs text-rose-800">
                        <strong>Alasan penolakan:</strong> {doc.rejectReason}
                      </div>
                    )}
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
              <EoBankAccountCard
                applicationId={item.id}
                rekening={item.rekening}
                adminName={currentReviewerName}
              />
            </dl>

            {/* Ringkasan akun penyelenggara yang telah dibuat (tanpa kode peran internal) */}
            {item.pengguna && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span>Akun Penyelenggara</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-emerald-800/80">Nama Akun</p>
                    <p className="font-bold text-emerald-950">
                      {item.pengguna.nama}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-emerald-800/80">
                      Email Masuk
                    </p>
                    <p className="font-mono font-bold text-emerald-950 break-all">
                      {item.pengguna.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-emerald-800/80">
                      Status Akun
                    </p>
                    <p className="font-bold text-emerald-950">
                      {item.status === EO_APPLICATION_STATUS.DICABUT
                        ? "Dinonaktifkan"
                        : item.status === EO_APPLICATION_STATUS.DISETUJUI
                        ? "Menunggu aktivasi"
                        : "Belum aktif"}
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
                {/* Ringkasan Hasil Keputusan (keputusan, oleh siapa, kapan, catatan) */}
                <div
                  className={`rounded-2xl border p-4 text-xs space-y-2.5 ${
                    item.status === EO_APPLICATION_STATUS.DISETUJUI
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : item.status === EO_APPLICATION_STATUS.MENUNGGU_EO
                      ? "border-brand-200 bg-brand-50/70 text-brand-950"
                      : "border-rose-200 bg-rose-50 text-rose-950"
                  }`}
                >
                  <p className="font-extrabold">
                    {item.status === EO_APPLICATION_STATUS.DISETUJUI
                      ? "Pengajuan disetujui"
                      : item.status === EO_APPLICATION_STATUS.MENUNGGU_EO
                      ? "Permintaan perbaikan dikirim"
                      : item.status === EO_APPLICATION_STATUS.DICABUT
                      ? "Persetujuan dicabut"
                      : "Pengajuan ditolak"}
                  </p>
                  <p className="leading-relaxed">
                    {item.status === EO_APPLICATION_STATUS.DISETUJUI
                      ? `Akun penyelenggara untuk '${item.organizationName}' telah dibuat. Status: Menunggu aktivasi.`
                      : item.status === EO_APPLICATION_STATUS.MENUNGGU_EO
                      ? `Permintaan perbaikan untuk '${item.organizationName}' telah dicatat. Pendaftar perlu melengkapi data atau dokumen sesuai alasan di bawah.`
                      : item.status === EO_APPLICATION_STATUS.DICABUT
                      ? `Persetujuan untuk '${item.organizationName}' telah dicabut dan tautan aktivasi tidak lagi berlaku.`
                      : `Pengajuan '${item.organizationName}' telah ditolak. Pendaftar tidak dibuatkan akun penyelenggara.`}
                  </p>

                  <dl className="grid grid-cols-2 gap-2 border-t border-black/10 pt-2 text-[11px]">
                    <div>
                      <dt className="opacity-75">Keputusan</dt>
                      <dd className="font-bold">{statusMeta.label}</dd>
                    </div>
                    <div>
                      <dt className="opacity-75">Oleh</dt>
                      <dd className="font-bold">
                        {item.reviewedBy || "Admin"}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="opacity-75">Waktu keputusan</dt>
                      <dd className="font-bold">
                        {item.decidedAtLabel || "—"}
                      </dd>
                    </div>
                  </dl>

                  {item.catatan && (
                    <p className="rounded-xl border border-black/10 bg-white/75 px-3 py-2 text-[11px]">
                      <strong>Alasan / catatan:</strong> {item.catatan}
                    </p>
                  )}
                </div>

                {item.status === EO_APPLICATION_STATUS.DISETUJUI && (
                  <>
                    <EoActivationInvitePanel
                      email={item.email}
                      invite={activationInvite}
                      fallbackStatus={item.activationStatus}
                      fallbackExpiresAtLabel={item.activationExpiresAtLabel}
                      resending={busyAction === "resend"}
                      onResend={handleResendInvite}
                    />

                    {/* Tindakan berbahaya: Cabut persetujuan */}
                    <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-3.5 text-xs space-y-2">
                      <p className="font-bold text-rose-900">
                        Tindakan Pencabutan
                      </p>
                      <p className="text-[11px] leading-relaxed text-rose-800">
                        Cabut persetujuan apabila ditemukan ketidaksesuaian
                        dokumen atau pelanggaran ketentuan. Alasan wajib diisi.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        fullWidth
                        rounded="xl"
                        isLoading={busyAction === "revoke"}
                        disabled={actionBusy}
                        onClick={() => setReasonModalMode("revoke")}
                        leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                        className="border-rose-300 bg-white text-rose-700 hover:bg-rose-50 hover:text-rose-800 hover:translate-y-0"
                      >
                        Cabut persetujuan
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                {!canApprove && (
                  <div
                    role="status"
                    className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1"
                  >
                    <p className="font-extrabold">
                      Persetujuan belum dapat dilakukan
                    </p>
                    <ul className="list-disc pl-4 text-[11px] leading-relaxed text-amber-900 space-y-0.5">
                      {missingRequirements.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="decision-note"
                    className="block text-xs font-bold text-slate-700"
                  >
                    Catatan Persetujuan (opsional)
                  </label>
                  <textarea
                    id="decision-note"
                    rows={2}
                    disabled={actionBusy}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Catatan singkat untuk riwayat persetujuan (opsional)..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-500 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <Button
                    type="button"
                    fullWidth
                    rounded="xl"
                    isLoading={busyAction === "approve"}
                    disabled={actionBusy || !canApprove}
                    title={
                      !canApprove ? missingRequirements.join(" ") : undefined
                    }
                    onClick={handleApproveApplication}
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    className="bg-emerald-600 text-white hover:bg-emerald-700 hover:translate-y-0"
                  >
                    Setujui &amp; Kirim Undangan
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    rounded="xl"
                    isLoading={busyAction === "revision"}
                    disabled={actionBusy}
                    onClick={() => setReasonModalMode("revision")}
                    leftIcon={<RotateCcw className="h-4 w-4" />}
                    className="border-brand-300 text-brand-800 hover:bg-brand-50 hover:translate-y-0"
                  >
                    Minta Perbaikan
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    rounded="xl"
                    isLoading={busyAction === "reject"}
                    disabled={actionBusy}
                    onClick={() => setReasonModalMode("reject")}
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

      {/* Modal Alasan Terstruktur (Minta Perbaikan / Tolak / Cabut Persetujuan) */}
      <EoDecisionReasonModal
        key={reasonModalMode || "closed"}
        open={Boolean(reasonModalMode)}
        mode={reasonModalMode || "reject"}
        organizationName={item.organizationName}
        reasonOptions={
          reasonModalMode === "revoke"
            ? EO_REVOKE_REASON_OPTIONS
            : EO_DECISION_REASON_OPTIONS
        }
        busy={actionBusy}
        onClose={() => setReasonModalMode(null)}
        onSubmit={handleStructuredReasonSubmit}
      />

      {/* Modal Pratinjau Dokumen Berwatermark */}
      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        document={previewDoc}
        organizationName={item.organizationName}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
