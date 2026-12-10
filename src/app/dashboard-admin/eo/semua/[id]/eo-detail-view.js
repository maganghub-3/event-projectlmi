"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileText,
  Landmark,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";
import Button from "@/components/ui/button";
import { StatusBadge } from "@/components/table";
import DocumentPreviewModal from "@/components/eo/document-preview-modal";
import notify from "@/lib/sweetalert";
import { EO_JENIS_LABELS } from "@/constants/eo-applications";
import {
  appendAuditLog,
  formatRupiah,
  useAdminStore,
} from "@/data/admin-dashboard-store";

const VERIF_META = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU: { label: "Menunggu verifikasi", tone: "warning" },
  DITANGGUHKAN: { label: "Ditangguhkan", tone: "danger" },
  BELUM: { label: "Belum diajukan", tone: "neutral" },
};

const DOC_META = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu verifikasi", tone: "warning" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  BELUM_DIUNGGAH: { label: "Belum diunggah", tone: "neutral" },
};

export default function EoDetailView({ id }) {
  const { data, update } = useAdminStore();
  const [previewDoc, setPreviewDoc] = useState(null);

  const eo = (data.organizers || []).find((o) => o.id === id) || null;
  const eoEvents = eo
    ? (data.events || []).filter(
        (ev) => ev.organizerName?.toLowerCase() === eo.name.toLowerCase()
      )
    : [];

  if (!eo) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-xs space-y-4">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
          <AlertCircle className="h-6 w-6" />
        </span>
        <h2 className="text-lg font-extrabold text-slate-900">
          Penyelenggara tidak ditemukan
        </h2>
        <p className="text-xs text-slate-600">
          Data penyelenggara dengan ID <strong className="font-mono">{id}</strong>{" "}
          tidak ditemukan pada direktori aktif.
        </p>
        <Button
          href="/dashboard-admin/eo/semua"
          variant="outline"
          size="sm"
          rounded="xl"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Kembali ke Semua Penyelenggara
        </Button>
      </div>
    );
  }

  const verifMeta = VERIF_META[eo.statusVerifikasi] || VERIF_META.BELUM;
  const isSuspended =
    eo.status === "NONAKTIF" || eo.statusVerifikasi === "DITANGGUHKAN";
  const verifiedDocsCount = (eo.documents || []).filter(
    (d) => d.status === "TERVERIFIKASI"
  ).length;

  const handleToggleSuspend = async () => {
    const ok = await notify.confirm({
      title: isSuspended ? "Aktifkan Kembali EO?" : "Tangguhkan Akun EO?",
      text: isSuspended
        ? `"${eo.name}" akan diaktifkan kembali dan dapat mengelola serta menerbitkan event.`
        : `"${eo.name}" tidak akan dapat menerbitkan event baru hingga diaktifkan kembali.`,
      confirmText: isSuspended ? "Aktifkan EO" : "Tangguhkan",
      cancelText: "Batal",
      danger: !isSuspended,
    });
    if (!ok) return;

    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              status: isSuspended ? "AKTIF" : "NONAKTIF",
              statusVerifikasi: isSuspended ? "TERVERIFIKASI" : "DITANGGUHKAN",
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: isSuspended ? "AKTIFKAN_EO" : "TANGGUHKAN_EO",
        entity: "Penyelenggara",
        target: eo.name,
        detail: isSuspended
          ? `Mengaktifkan kembali akun EO ${eo.name}.`
          : `Menangguhkan sementara akun EO ${eo.name}.`,
      }),
    }));
    notify.success(
      isSuspended
        ? `${eo.name} berhasil diaktifkan kembali.`
        : `${eo.name} telah ditangguhkan.`
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button
          href="/dashboard-admin/eo/semua"
          variant="outline"
          size="sm"
          rounded="xl"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          className="w-full justify-center hover:translate-y-0 sm:w-auto"
        >
          Kembali ke Semua Penyelenggara
        </Button>

        <Button
          type="button"
          variant={isSuspended ? "primary" : "outline"}
          size="sm"
          rounded="xl"
          onClick={handleToggleSuspend}
          leftIcon={
            isSuspended ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Ban className="h-4 w-4" />
            )
          }
          className={
            isSuspended
              ? "w-full justify-center bg-emerald-600 hover:bg-emerald-700 hover:translate-y-0 sm:w-auto"
              : "w-full justify-center border-rose-300 text-rose-700 hover:bg-rose-50 hover:translate-y-0 sm:w-auto"
          }
        >
          {isSuspended ? "Aktifkan Kembali EO" : "Tangguhkan Akun EO"}
        </Button>
      </div>

      {/* Header Profil EO */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={verifMeta.label} tone={verifMeta.tone} />
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                {EO_JENIS_LABELS[eo.jenis] || eo.jenis}
              </span>
              <span className="text-xs text-slate-600">· {eo.city}</span>
            </div>
            <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
              {eo.name}
            </h2>
            <p className="text-xs text-slate-600">
              Slug publik: <span className="font-mono text-slate-800">/penyelenggara/{eo.slug}</span>{" "}
              · Terdaftar sejak {eo.submittedAt}
            </p>
          </div>
        </div>

        {/* KPI Ringkas */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold text-slate-600">
              Total Pendapatan
            </p>
            <p className="mt-1 text-base font-black text-slate-900 tabular-nums">
              {formatRupiah(eo.totalRevenue)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold text-slate-600">
              Jumlah Event
            </p>
            <p className="mt-1 text-base font-black text-slate-900 tabular-nums">
              {eo.eventsCount || 0} acara
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold text-slate-600">
              Dokumen Terverifikasi
            </p>
            <p className="mt-1 text-base font-black text-slate-900 tabular-nums">
              {verifiedDocsCount}/{(eo.documents || []).length} berkas
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold text-slate-600">
              Rekening Pencairan
            </p>
            <p className="mt-1 truncate text-sm font-extrabold text-slate-900">
              {eo.rekening?.namaBank || "—"}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kiri: Dokumen & Event */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileText className="h-4 w-4 text-brand-700" />
              <h3 className="text-base font-extrabold text-slate-900">
                Dokumen Legalitas Terunggah
              </h3>
            </div>

            <div className="space-y-2.5">
              {(eo.documents || []).map((doc) => {
                const docMeta = DOC_META[doc.status] || DOC_META.MENUNGGU_VERIFIKASI;
                return (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">{doc.label}</p>
                      <p className="truncate font-mono text-[11px] text-slate-600">
                        {doc.file}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={docMeta.label} tone={docMeta.tone} />
                      {doc.file && doc.file !== "-" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          rounded="lg"
                          onClick={() =>
                            setPreviewDoc({
                              ...doc,
                              rejectReason: doc.alasan || "",
                            })
                          }
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          className="h-8 px-2.5 text-xs hover:translate-y-0"
                        >
                          Pratinjau
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <CalendarDays className="h-4 w-4 text-brand-700" />
              <h3 className="text-base font-extrabold text-slate-900">
                Daftar Event Penyelenggara ({eoEvents.length})
              </h3>
            </div>

            {eoEvents.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-600">
                Penyelenggara ini belum menerbitkan acara di platform.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {eoEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">{ev.title}</p>
                      <p className="text-[11px] text-slate-600">
                        {ev.date} · {ev.city} · Terjual {ev.sold}/{ev.capacity}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-bold text-slate-900">
                        {formatRupiah(ev.revenue)}
                      </p>
                      <span className="text-[11px] font-semibold text-slate-600">
                        {ev.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Kanan: Kontak PIC & Rekening */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-brand-700" />
                <h3 className="text-base font-extrabold text-slate-900">
                  Kontak Penanggung Jawab (PIC)
                </h3>
              </div>
              <ShieldCheck className="h-4 w-4 text-brand-700" />
            </div>

            <dl className="space-y-3 text-xs">
              <div>
                <dt className="font-semibold text-slate-600">Nama PIC</dt>
                <dd className="mt-0.5 font-bold text-slate-900">{eo.picName}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">Email Akun</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900">
                  <Mail className="h-3.5 w-3.5 text-brand-700" />
                  <span>{eo.email}</span>
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">Nomor WhatsApp</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900">
                  <Phone className="h-3.5 w-3.5 text-emerald-700" />
                  <span>{eo.phone}</span>
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Landmark className="h-4 w-4 text-brand-700" />
                <h3 className="text-base font-extrabold text-slate-900">
                  Rekening Pencairan
                </h3>
              </div>
              <StatusBadge
                label={
                  eo.rekening?.status === "TERVERIFIKASI"
                    ? "Terverifikasi"
                    : eo.rekening?.status === "MENUNGGU_VERIFIKASI"
                    ? "Menunggu"
                    : "Belum verifikasi"
                }
                tone={
                  eo.rekening?.status === "TERVERIFIKASI"
                    ? "success"
                    : eo.rekening?.status === "MENUNGGU_VERIFIKASI"
                    ? "warning"
                    : "neutral"
                }
              />
            </div>

            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="font-semibold text-slate-600">Bank &amp; Nomor</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {eo.rekening?.namaBank || "—"}{" "}
                  <span className="font-mono text-slate-700">
                    ({eo.rekening?.nomorRekeningMasked || "—"})
                  </span>
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-600">Nama Pemilik</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {eo.rekening?.namaPemilik || "—"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        document={previewDoc}
        organizationName={eo.name}
        picName={eo.picName}
        canReview={false}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
