"use client";

import { useState } from "react";
import Icon from "@/app/landing/Icon";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  appendAuditLog,
  formatRupiah,
  useAdminStore,
} from "@/data/admin-dashboard-store";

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

export default function AdminOrganizersPage() {
  const { data, update } = useAdminStore();
  const [tab, setTab] = useState("verifikasi");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedEoId, setSelectedEoId] = useState(null);

  const organizers = data.organizers || [];
  const pendingVerif = organizers.filter((o) => o.statusVerifikasi === "MENUNGGU");
  const pendingBankOrName = organizers.filter(
    (o) => o.rekening?.status === "MENUNGGU_VERIFIKASI" || Boolean(o.namaPengajuan)
  );
  const selectedEo = organizers.find((o) => o.id === selectedEoId) || null;

  const filteredAll = organizers.filter((o) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      o.name.toLowerCase().includes(q) ||
      o.picName.toLowerCase().includes(q) ||
      o.city.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q);
    const matchStatus = statusFilter === "ALL" || o.statusVerifikasi === statusFilter;
    return matchQuery && matchStatus;
  });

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
              documents: item.documents.map((d) => ({ ...d, status: "TERVERIFIKASI" })),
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
                d.status === "MENUNGGU_VERIFIKASI" ? { ...d, status: "DITOLAK" } : d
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
          ? { ...item, rekening: { ...item.rekening, status: "TERVERIFIKASI" } }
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
        item.id === eo.id
          ? { ...item, name: newName, namaPengajuan: null }
          : item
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

  return (
    <div className="space-y-6">
      {/* Tabs Header */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap gap-1.5">
        {[
          { id: "verifikasi", label: "Antrean Verifikasi", count: pendingVerif.length },
          { id: "rekening", label: "Rekening & Ganti Nama", count: pendingBankOrName.length },
          { id: "semua", label: "Semua Penyelenggara", count: organizers.length },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              tab === item.id
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>{item.label}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                tab === item.id
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {/* TAB 1: ANTREAN VERIFIKASI EO */}
      {tab === "verifikasi" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Antrean Verifikasi EO Baru</h2>
            <p className="text-xs text-slate-500">
              Periksa kelengkapan identitas penanggung jawab dan legalitas penyelenggara sebelum menyetujui.
            </p>
          </div>

          {pendingVerif.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <Icon name="checkBadge" className="mx-auto h-9 w-9 text-emerald-500 mb-2" />
              <p className="text-sm font-bold text-slate-800">Semua permohonan EO sudah ditinjau</p>
              <p className="text-xs text-slate-500 mt-1">Tidak ada antrean verifikasi baru saat ini.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingVerif.map((eo) => (
                <div
                  key={eo.id}
                  className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:bg-white hover:shadow-md transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-extrabold text-sm text-slate-900">{eo.name}</h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                        {eo.jenis}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                        {eo.city}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      PIC: <strong>{eo.picName}</strong> • {eo.phone} • {eo.email}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {eo.documents.map((doc) => (
                        <span
                          key={doc.id}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white border border-slate-200 px-2.5 py-1 rounded-lg text-slate-700"
                        >
                          <Icon name="shield" className="w-3.5 h-3.5 text-brand-600" />
                          {doc.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedEoId(eo.id)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 transition"
                    >
                      Lihat Berkas
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectEo(eo)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
                    >
                      Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveEo(eo)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
                    >
                      Setujui EO
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: REKENING & GANTI NAMA */}
      {tab === "rekening" && (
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
                    <div key={eo.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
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
                          Verifikasi Rekening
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
      )}

      {/* TAB 3: SEMUA PENYELENGGARA */}
      {tab === "semua" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full sm:w-72">
              <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama EO, PIC, kota..."
                className="bg-transparent text-xs outline-none w-full text-slate-800 placeholder-slate-400 font-medium"
              />
            </div>

            <FormSelect
              name="eoStatusFilter"
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full sm:w-52"
              options={[
                { value: "ALL", label: "Semua Status Verifikasi" },
                { value: "TERVERIFIKASI", label: "Terverifikasi" },
                { value: "MENUNGGU", label: "Menunggu Verifikasi" },
                { value: "DITANGGUHKAN", label: "Ditangguhkan" },
              ]}
            />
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

      {/* MODAL DETAIL BERKAS EO */}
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
              {selectedEo.statusVerifikasi === "MENUNGGU" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      handleRejectEo(selectedEo);
                      setSelectedEoId(null);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-rose-600 border border-rose-200 hover:bg-rose-50"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleApproveEo(selectedEo);
                      setSelectedEoId(null);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Setujui EO
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
