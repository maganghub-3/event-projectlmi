"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  appendAuditLog,
  formatRupiah,
  useAdminStore,
} from "@/data/admin-dashboard-store";

const APP_BADGE = {
  MENUNGGU: { label: "Menunggu Tinjauan", cls: "bg-amber-100 text-amber-800" },
  REVISI: { label: "Perlu Revisi", cls: "bg-brand-100 text-brand-700" },
  DISETUJUI: { label: "Disetujui", cls: "bg-emerald-100 text-emerald-800" },
  DITOLAK: { label: "Ditolak", cls: "bg-rose-100 text-rose-700" },
};

const VERIF_BADGE = {
  MENUNGGU: { label: "Menunggu Verifikasi", cls: "bg-amber-100 text-amber-800" },
  TERVERIFIKASI: { label: "Terverifikasi", cls: "bg-emerald-100 text-emerald-800" },
  DITANGGUHKAN: { label: "Ditangguhkan", cls: "bg-rose-100 text-rose-700" },
  BELUM: { label: "Belum Diajukan", cls: "bg-slate-100 text-slate-600" },
};

const BANK_BADGE = {
  MENUNGGU_VERIFIKASI: { label: "Menunggu", cls: "bg-amber-100 text-amber-800" },
  TERVERIFIKASI: { label: "Terverifikasi", cls: "bg-emerald-100 text-emerald-800" },
  BELUM_DIVERIFIKASI: { label: "Belum Verifikasi", cls: "bg-slate-100 text-slate-600" },
};

export default function EoManagerView({ section = "pendaftaran" }) {
  const { data, update } = useAdminStore();

  // Pendaftaran state
  const [appStatusFilter, setAppStatusFilter] = useState("ALL");
  const [reviewAppId, setReviewAppId] = useState(null);
  const [reviewNote, setReviewNote] = useState("");

  // Verifikasi dokumen state
  const [selectedEoId, setSelectedEoId] = useState(null);
  const [docRejectTarget, setDocRejectTarget] = useState(null);
  const [docRejectReason, setDocRejectReason] = useState("");

  // Semua EO state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [jenisFilter, setJenisFilter] = useState("ALL");

  const applications = data.eoApplications || [];
  const organizers = data.organizers || [];

  const pendingAppCount = applications.filter((a) => a.status === "MENUNGGU").length;
  const pendingVerif = organizers.filter((o) => o.statusVerifikasi === "MENUNGGU");
  const pendingBankOrName = organizers.filter(
    (o) => o.rekening?.status === "MENUNGGU_VERIFIKASI" || Boolean(o.namaPengajuan)
  );

  const reviewApp = applications.find((a) => a.id === reviewAppId) || null;
  const selectedEo = organizers.find((o) => o.id === selectedEoId) || null;

  const filteredApps = applications.filter(
    (a) => appStatusFilter === "ALL" || a.status === appStatusFilter
  );

  const filteredAll = organizers.filter((o) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      o.name.toLowerCase().includes(q) ||
      o.picName.toLowerCase().includes(q) ||
      o.city.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q);
    const matchStatus = statusFilter === "ALL" || o.statusVerifikasi === statusFilter;
    const matchJenis = jenisFilter === "ALL" || o.jenis === jenisFilter;
    return matchQuery && matchStatus && matchJenis;
  });

  /* ------------------- AKSI 1: PENDAFTARAN EO BARU ------------------- */
  const handleApproveApplication = async (app) => {
    const confirmed = await notify.confirm({
      title: "Setujui Pendaftaran EO?",
      text: `"${app.name}" akan diaktifkan sebagai akun Penyelenggara (ADMIN_EVENT) dan langsung masuk ke daftar EO untuk tahap verifikasi dokumen.`,
      confirmText: "Ya, Setujui & Aktifkan",
      cancelText: "Batal",
    });
    if (!confirmed) return;

    const newOrgId = `eo-${Date.now()}`;
    update((prev) => ({
      ...prev,
      eoApplications: prev.eoApplications.map((item) =>
        item.id === app.id
          ? { ...item, status: "DISETUJUI", reviewNote: reviewNote.trim() }
          : item
      ),
      organizers: [
        {
          id: newOrgId,
          name: app.name,
          slug: app.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          picName: app.picName,
          phone: app.phone,
          email: app.email,
          jenis: app.jenis,
          category: app.category,
          city: app.city,
          status: "AKTIF",
          statusVerifikasi: "BELUM",
          submittedAt: app.submittedAt,
          eventsCount: 0,
          totalRevenue: 0,
          namaPengajuan: null,
          documents: [
            { id: `doc-${Date.now()}-1`, label: "KTP Penanggung Jawab", status: "BELUM_DIUNGGAH", file: "-" },
          ],
          rekening: {
            namaBank: "-",
            nomorRekeningMasked: "-",
            namaPemilik: app.picName,
            status: "BELUM_DIVERIFIKASI",
          },
          rekeningHistory: [],
        },
        ...(prev.organizers || []),
      ],
      auditLogs: appendAuditLog(prev, {
        action: "SETUJUI_PENDAFTARAN_EO",
        entity: "Penyelenggara",
        target: app.name,
        detail: `Menyetujui pendaftaran calon EO ${app.name} (PIC: ${app.picName}).`,
      }),
    }));
    setReviewAppId(null);
    setReviewNote("");
    notify.success(`Pendaftaran "${app.name}" disetujui dan akun EO aktif.`);
  };

  const handleRevisionOrRejectApp = (app, nextStatus) => {
    const note = reviewNote.trim();
    if (!note) {
      notify.error("Isi catatan/alasan terlebih dahulu agar pendaftar tahu bagian yang perlu diperbaiki.");
      return;
    }
    update((prev) => ({
      ...prev,
      eoApplications: prev.eoApplications.map((item) =>
        item.id === app.id ? { ...item, status: nextStatus, reviewNote: note } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: nextStatus === "REVISI" ? "MINTA_REVISI_EO" : "TOLAK_PENDAFTARAN_EO",
        entity: "Penyelenggara",
        target: app.name,
        detail: `${nextStatus === "REVISI" ? "Meminta revisi" : "Menolak"} pendaftaran ${app.name}: "${note}".`,
      }),
    }));
    setReviewAppId(null);
    setReviewNote("");
    notify.warning(
      nextStatus === "REVISI"
        ? `Permintaan revisi dikirim ke ${app.name}.`
        : `Pendaftaran ${app.name} ditolak.`
    );
  };

  /* ------------------- AKSI 2: VERIFIKASI DOKUMEN ------------------- */
  const handleApproveSingleDoc = (eo, doc) => {
    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              documents: item.documents.map((d) =>
                d.id === doc.id ? { ...d, status: "TERVERIFIKASI", alasan: "" } : d
              ),
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "VERIFIKASI_DOKUMEN",
        entity: "DokumenPenyelenggara",
        target: `${eo.name} — ${doc.label}`,
        detail: `Dokumen "${doc.label}" (${doc.file}) dinyatakan valid.`,
      }),
    }));
    notify.success(`Dokumen "${doc.label}" disetujui.`);
  };

  const handleConfirmRejectDoc = () => {
    if (!docRejectTarget) return;
    const reason = docRejectReason.trim();
    if (!reason) {
      notify.error("Masukkan alasan penolakan dokumen.");
      return;
    }
    const { eo, doc } = docRejectTarget;
    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              documents: item.documents.map((d) =>
                d.id === doc.id ? { ...d, status: "DITOLAK", alasan: reason } : d
              ),
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "TOLAK_DOKUMEN",
        entity: "DokumenPenyelenggara",
        target: `${eo.name} — ${doc.label}`,
        detail: `Menolak dokumen "${doc.label}" dengan alasan: ${reason}`,
      }),
    }));
    setDocRejectTarget(null);
    setDocRejectReason("");
    notify.warning(`Dokumen "${doc.label}" ditolak.`);
  };

  const handleApproveEo = async (eo) => {
    const confirmed = await notify.confirm({
      title: "Setujui Verifikasi EO?",
      text: `Akun "${eo.name}" akan mendapat lencana Terverifikasi dan dapat langsung menerbitkan event resmi.`,
      confirmText: "Ya, Setujui EO",
      cancelText: "Batal",
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              statusVerifikasi: "TERVERIFIKASI",
              status: "AKTIF",
              documents: item.documents.map((d) => ({ ...d, status: "TERVERIFIKASI", alasan: "" })),
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "VERIFIKASI_EO",
        entity: "Penyelenggara",
        target: eo.name,
        detail: `Menyetujui verifikasi EO ${eo.name} beserta seluruh dokumen KYC.`,
      }),
    }));
    notify.success(`${eo.name} berhasil diverifikasi.`);
  };

  const handleRejectEo = async (eo) => {
    const confirmed = await notify.confirm({
      title: "Tolak / Tangguhkan EO?",
      text: `Status verifikasi "${eo.name}" akan diubah menjadi Ditangguhkan dan EO diminta melengkapi ulang berkas.`,
      confirmText: "Tolak Pengajuan",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              statusVerifikasi: "DITANGGUHKAN",
              documents: item.documents.map((d) =>
                d.status === "MENUNGGU_VERIFIKASI"
                  ? { ...d, status: "DITOLAK", alasan: "Berkas perlu diperbaiki ulang." }
                  : d
              ),
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "TOLAK_VERIFIKASI_EO",
        entity: "Penyelenggara",
        target: eo.name,
        detail: `Menolak/menangguhkan pengajuan verifikasi EO ${eo.name}.`,
      }),
    }));
    notify.warning(`Pengajuan ${eo.name} ditolak.`);
  };

  /* ------------------- AKSI 3 & 4: REKENING, NAMA, SUSPEND ------------------- */
  const handleToggleSuspend = async (eo) => {
    const isSuspended = eo.status === "NONAKTIF" || eo.statusVerifikasi === "DITANGGUHKAN";
    const confirmed = await notify.confirm({
      title: isSuspended ? "Aktifkan Kembali EO?" : "Tangguhkan Akun EO?",
      text: isSuspended
        ? `"${eo.name}" akan diaktifkan kembali dan dapat mengelola event.`
        : `"${eo.name}" tidak akan bisa menerbitkan event baru sampai diaktifkan kembali.`,
      confirmText: isSuspended ? "Aktifkan EO" : "Tangguhkan",
      cancelText: "Batal",
      danger: !isSuspended,
    });
    if (!confirmed) return;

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
    notify.success(isSuspended ? `${eo.name} telah diaktifkan.` : `${eo.name} telah ditangguhkan.`);
  };

  const handleApproveBank = (eo) => {
    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              rekening: { ...item.rekening, status: "TERVERIFIKASI" },
              rekeningHistory: [
                {
                  id: `rh-${Date.now()}`,
                  actor: "Super Administrator",
                  namaBank: item.rekening.namaBank,
                  last4: item.rekening.nomorRekeningMasked.slice(-4),
                  catatan: "Rekening diverifikasi & kunci pencairan dibuka",
                  createdAt: new Date().toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                },
                ...(item.rekeningHistory || []),
              ],
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "VERIFIKASI_REKENING",
        entity: "RekeningPenyelenggara",
        target: eo.name,
        detail: `Menyetujui rekening ${eo.rekening.namaBank} (${eo.rekening.nomorRekeningMasked}) a.n. ${eo.rekening.namaPemilik}.`,
      }),
    }));
    notify.success(`Rekening pencairan ${eo.name} diverifikasi.`);
  };

  const handleApproveNameChange = (eo) => {
    const oldName = eo.name;
    const newName = eo.namaPengajuan;
    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id ? { ...item, name: newName, namaPengajuan: null } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "SETUJUI_GANTI_NAMA_EO",
        entity: "Penyelenggara",
        target: newName,
        detail: `Menyetujui perubahan nama EO dari "${oldName}" menjadi "${newName}".`,
      }),
    }));
    notify.success(`Nama EO diubah menjadi "${newName}".`);
  };

  const handleRejectNameChange = (eo) => {
    const proposed = eo.namaPengajuan;
    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id ? { ...item, namaPengajuan: null } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "TOLAK_GANTI_NAMA_EO",
        entity: "Penyelenggara",
        target: eo.name,
        detail: `Menolak pengajuan perubahan nama "${proposed}".`,
      }),
    }));
    notify.toast(`Pengajuan ganti nama "${proposed}" ditolak.`);
  };

  const navTabs = [
    {
      id: "pendaftaran",
      label: "Pendaftaran EO Baru",
      href: "/dashboard-admin/eo/pendaftaran",
      count: pendingAppCount,
    },
    {
      id: "verifikasi",
      label: "Verifikasi Dokumen",
      href: "/dashboard-admin/eo/verifikasi",
      count: pendingVerif.length,
    },
    {
      id: "rekening",
      label: "Rekening & Ganti Nama",
      href: "/dashboard-admin/eo/rekening",
      count: pendingBankOrName.length,
    },
    {
      id: "semua",
      label: "Semua Penyelenggara",
      href: "/dashboard-admin/eo/semua",
      count: organizers.length,
    },
  ];

  const allBankHistory = organizers
    .flatMap((o) =>
      (o.rekeningHistory || []).map((h) => ({ ...h, eoName: o.name }))
    )
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Sub-Menu Navigation Bar (sinkron dengan sub-menu di sidebar) */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap gap-1.5">
        {navTabs.map((item) => {
          const active = section === item.id;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {item.count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* SECTION 1: PENDAFTARAN EO BARU */}
      {section === "pendaftaran" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Antrean Pendaftaran Calon EO Baru
              </h2>
              <p className="text-xs text-slate-500">
                Tinjau profil organisasi, portofolio, dan PIC pendaftar sebelum mengaktifkan hak akses Penyelenggara.
              </p>
            </div>

            <FormSelect
              name="appStatusFilter"
              value={appStatusFilter}
              onValueChange={setAppStatusFilter}
              className="w-full sm:w-48"
              options={[
                { value: "ALL", label: "Semua Status" },
                { value: "MENUNGGU", label: "Menunggu Tinjauan" },
                { value: "REVISI", label: "Perlu Revisi" },
                { value: "DISETUJUI", label: "Disetujui" },
                { value: "DITOLAK", label: "Ditolak" },
              ]}
            />
          </div>

          {filteredApps.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <Icon name="checkBadge" className="mx-auto h-9 w-9 text-emerald-500 mb-2" />
              <p className="text-sm font-bold text-slate-800">Tidak ada pengajuan pendaftaran</p>
              <p className="text-xs text-slate-500 mt-1">
                Pengajuan baru dari halaman pendaftaran penyelenggara akan muncul otomatis di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredApps.map((app) => {
                const badge = APP_BADGE[app.status] || APP_BADGE.MENUNGGU;
                return (
                  <div
                    key={app.id}
                    className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:bg-white hover:shadow-md transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-sm text-slate-900">{app.name}</h3>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                          {app.jenis}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                          {app.city}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        PIC: <strong>{app.picName}</strong> • {app.phone} • {app.email}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-2">{app.description}</p>
                      {app.reviewNote && (
                        <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-1.5">
                          Catatan Admin: {app.reviewNote}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-400">
                        Kategori: <strong>{app.category}</strong> • Diajukan {app.submittedAt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setReviewAppId(app.id);
                          setReviewNote(app.reviewNote || "");
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition"
                      >
                        {app.status === "MENUNGGU" || app.status === "REVISI"
                          ? "Tinjau Pengajuan"
                          : "Lihat Detail"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: VERIFIKASI DOKUMEN KYC */}
      {section === "verifikasi" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Antrean Verifikasi Dokumen KYC
            </h2>
            <p className="text-xs text-slate-500">
              Periksa setiap berkas KTP, NPWP, NIB/SIUP, atau SK Komunitas. Anda dapat menyetujui atau menolak per dokumen beserta alasannya.
            </p>
          </div>

          {pendingVerif.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <Icon name="checkBadge" className="mx-auto h-9 w-9 text-emerald-500 mb-2" />
              <p className="text-sm font-bold text-slate-800">Semua dokumen KYC sudah ditinjau</p>
              <p className="text-xs text-slate-500 mt-1">Tidak ada antrean verifikasi dokumen saat ini.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingVerif.map((eo) => (
                <div
                  key={eo.id}
                  className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-sm text-slate-900">{eo.name}</h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                          {eo.jenis}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                          {eo.city}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        PIC: <strong>{eo.picName}</strong> • {eo.phone} • {eo.email}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRejectEo(eo)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
                      >
                        Tolak Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproveEo(eo)}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
                      >
                        Verifikasi EO
                      </button>
                    </div>
                  </div>

                  {/* Checklist Per Dokumen */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {eo.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-3.5 rounded-xl bg-white border border-slate-200/90 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900">{doc.label}</p>
                            <p className="text-[11px] text-slate-400 font-mono truncate">{doc.file}</p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              doc.status === "TERVERIFIKASI"
                                ? "bg-emerald-100 text-emerald-700"
                                : doc.status === "DITOLAK"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {doc.status.replaceAll("_", " ")}
                          </span>
                        </div>

                        {doc.alasan && (
                          <p className="text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-lg">
                            Alasan ditolak: {doc.alasan}
                          </p>
                        )}

                        <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => handleApproveSingleDoc(eo, doc)}
                            className="text-[11px] font-bold text-emerald-700 hover:underline"
                          >
                            Setujui Berkas
                          </button>
                          <span className="text-slate-300">•</span>
                          <button
                            type="button"
                            onClick={() => {
                              setDocRejectTarget({ eo, doc });
                              setDocRejectReason(doc.alasan || "");
                            }}
                            className="text-[11px] font-bold text-rose-600 hover:underline"
                          >
                            Tolak Berkas
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 3: REKENING & GANTI NAMA */}
      {section === "rekening" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Verifikasi Rekening Pencairan</h2>
                <p className="text-xs text-slate-500">
                  Pastikan nama pemilik rekening sesuai dengan identitas PIC atau badan usaha EO.
                </p>
              </div>

              {organizers.filter((o) => o.rekening?.status === "MENUNGGU_VERIFIKASI").length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-6 rounded-2xl text-center border border-dashed border-slate-200">
                  Tidak ada rekening yang menunggu verifikasi.
                </p>
              ) : (
                <div className="space-y-3">
                  {organizers
                    .filter((o) => o.rekening?.status === "MENUNGGU_VERIFIKASI")
                    .map((eo) => (
                      <div key={eo.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-extrabold text-slate-900">{eo.name}</p>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {eo.rekening.namaBank} • <span className="font-mono">{eo.rekening.nomorRekeningMasked}</span>
                            </p>
                            <p className="text-[11px] text-slate-500">a.n. {eo.rekening.namaPemilik}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleApproveBank(eo)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white transition shrink-0"
                          >
                            Verifikasi
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>

            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Pengajuan Perubahan Nama EO</h2>
                <p className="text-xs text-slate-500">
                  Nama EO yang sudah terverifikasi tidak dapat diubah sepihak tanpa persetujuan admin.
                </p>
              </div>

              {organizers.filter((o) => Boolean(o.namaPengajuan)).length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-6 rounded-2xl text-center border border-dashed border-slate-200">
                  Tidak ada pengajuan perubahan nama EO.
                </p>
              ) : (
                <div className="space-y-3">
                  {organizers
                    .filter((o) => Boolean(o.namaPengajuan))
                    .map((eo) => (
                      <div key={eo.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
                        <div>
                          <p className="text-[11px] font-semibold text-slate-500">Nama Saat Ini</p>
                          <p className="text-sm font-bold text-slate-800">{eo.name}</p>
                          <p className="text-[11px] font-semibold text-brand-700 mt-2">Nama Baru Diajukan</p>
                          <p className="text-sm font-extrabold text-slate-900">{eo.namaPengajuan}</p>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleRejectNameChange(eo)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
                          >
                            Tolak
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApproveNameChange(eo)}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
                          >
                            Setujui Perubahan
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </div>

          {/* Riwayat Perubahan Rekening */}
          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-3">
            <h3 className="text-base font-extrabold text-slate-900">Riwayat Perubahan Rekening</h3>
            {allBankHistory.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada riwayat perubahan rekening tercatat.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {allBankHistory.map((item) => (
                  <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {item.eoName} • {item.namaBank} (•••• {item.last4})
                      </p>
                      <p className="text-slate-500">{item.catatan} — oleh {item.actor}</p>
                    </div>
                    <span className="text-[11px] text-slate-400">{item.createdAt}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 4: SEMUA PENYELENGGARA */}
      {section === "semua" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full md:w-72">
              <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama EO, PIC, kota..."
                className="bg-transparent text-xs outline-none w-full text-slate-800 placeholder-slate-400 font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <FormSelect
                name="eoJenisFilter"
                value={jenisFilter}
                onValueChange={setJenisFilter}
                className="w-40"
                options={[
                  { value: "ALL", label: "Semua Jenis EO" },
                  { value: "PERORANGAN", label: "Perorangan" },
                  { value: "KOMUNITAS", label: "Komunitas" },
                  { value: "PERUSAHAAN", label: "Perusahaan" },
                ]}
              />
              <FormSelect
                name="eoStatusFilter"
                value={statusFilter}
                onValueChange={setStatusFilter}
                className="w-48"
                options={[
                  { value: "ALL", label: "Semua Status" },
                  { value: "TERVERIFIKASI", label: "Terverifikasi" },
                  { value: "MENUNGGU", label: "Menunggu Verifikasi" },
                  { value: "BELUM", label: "Belum Diajukan" },
                  { value: "DITANGGUHKAN", label: "Ditangguhkan" },
                ]}
              />
            </div>
          </div>

          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="pb-3 font-bold">Penyelenggara</th>
                  <th className="pb-3 font-bold">Jenis & Kota</th>
                  <th className="pb-3 font-bold">Rekening</th>
                  <th className="pb-3 font-bold">Performa</th>
                  <th className="pb-3 font-bold">Status</th>
                  <th className="pb-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAll.map((eo) => {
                  const badge = VERIF_BADGE[eo.statusVerifikasi] || VERIF_BADGE.BELUM;
                  const bankBadge = BANK_BADGE[eo.rekening?.status] || BANK_BADGE.BELUM_DIVERIFIKASI;
                  return (
                    <tr key={eo.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5">
                        <p className="font-bold text-slate-900">{eo.name}</p>
                        <p className="text-[11px] text-slate-400">{eo.picName} • {eo.email}</p>
                      </td>
                      <td className="py-3.5 text-slate-600">
                        <p className="font-semibold">{eo.jenis}</p>
                        <p className="text-[11px] text-slate-400">{eo.city}</p>
                      </td>
                      <td className="py-3.5">
                        <p className="font-semibold text-slate-700">{eo.rekening?.namaBank || "-"}</p>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${bankBadge.cls}`}>
                          {bankBadge.label}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <p className="font-bold text-slate-900">{formatRupiah(eo.totalRevenue)}</p>
                        <p className="text-[11px] text-slate-400">{eo.eventsCount} event</p>
                      </td>
                      <td className="py-3.5">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEoId(eo.id)}
                          className="text-xs font-bold text-brand-600 hover:underline"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSuspend(eo)}
                          className={`text-xs font-bold hover:underline ${
                            eo.statusVerifikasi === "DITANGGUHKAN" ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {eo.statusVerifikasi === "DITANGGUHKAN" ? "Aktifkan" : "Tangguhkan"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* MODAL 1: TINJAU PENDAFTARAN CALON EO */}
      {reviewApp && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReviewAppId(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{reviewApp.name}</h3>
                <p className="text-xs text-slate-500">
                  {reviewApp.jenis} • {reviewApp.category} • {reviewApp.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewAppId(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <Icon name="close" className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 text-xs space-y-1.5 border border-slate-200/80">
              <p><span className="text-slate-500">PIC:</span> <strong>{reviewApp.picName}</strong></p>
              <p><span className="text-slate-500">Kontak:</span> {reviewApp.phone} • {reviewApp.email}</p>
              <p><span className="text-slate-500">Portofolio:</span> {reviewApp.portfolio || "-"}</p>
              <p className="pt-1 text-slate-700 leading-relaxed">{reviewApp.description}</p>
            </div>

            {(reviewApp.status === "MENUNGGU" || reviewApp.status === "REVISI") && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Catatan Peninjauan / Alasan Revisi atau Penolakan
                </label>
                <textarea
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Contoh: Mohon sertakan tautan portofolio acara yang pernah dibuat..."
                  className="w-full rounded-2xl border border-slate-200 p-3 text-xs text-slate-800 focus:outline-none focus:border-brand-500"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReviewAppId(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Tutup
              </button>
              {(reviewApp.status === "MENUNGGU" || reviewApp.status === "REVISI") && (
                <>
                  <button
                    type="button"
                    onClick={() => handleRevisionOrRejectApp(reviewApp, "REVISI")}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-brand-700 bg-brand-50 border border-brand-200 hover:bg-brand-100"
                  >
                    Minta Revisi
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRevisionOrRejectApp(reviewApp, "DITOLAK")}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 border border-rose-200 hover:bg-rose-50"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveApplication(reviewApp)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Setujui &amp; Aktifkan EO
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: ALASAN TOLAK PER DOKUMEN */}
      {docRejectTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDocRejectTarget(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Tolak Dokumen: {docRejectTarget.doc.label}
            </h3>
            <p className="text-xs text-slate-500">
              EO ({docRejectTarget.eo.name}) akan melihat alasan ini untuk mengunggah ulang berkas yang sesuai.
            </p>
            <textarea
              rows={3}
              value={docRejectReason}
              onChange={(e) => setDocRejectReason(e.target.value)}
              placeholder="Contoh: Foto KTP terpotong / buram, mohon unggah foto yang terbaca jelas."
              className="w-full rounded-2xl border border-slate-200 p-3 text-xs text-slate-800 focus:outline-none focus:border-brand-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDocRejectTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmRejectDoc}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
              >
                Simpan Penolakan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: DETAIL EO */}
      {selectedEo && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedEoId(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">{selectedEo.name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedEo.jenis} • {selectedEo.city} • Diajukan {selectedEo.submittedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEoId(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <Icon name="close" className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 text-xs space-y-1.5 border border-slate-200/80">
              <p><span className="text-slate-500">Penanggung Jawab:</span> <strong>{selectedEo.picName}</strong></p>
              <p><span className="text-slate-500">Kontak PIC:</span> <strong>{selectedEo.phone}</strong> • {selectedEo.email}</p>
              <p>
                <span className="text-slate-500">Rekening Pencairan:</span>{" "}
                <strong>{selectedEo.rekening?.namaBank} {selectedEo.rekening?.nomorRekeningMasked}</strong> (a.n. {selectedEo.rekening?.namaPemilik})
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Dokumen Terunggah</p>
              {selectedEo.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-800">{doc.label}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{doc.file}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      doc.status === "TERVERIFIKASI"
                        ? "bg-emerald-100 text-emerald-700"
                        : doc.status === "DITOLAK"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {doc.status.replaceAll("_", " ")}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedEoId(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
