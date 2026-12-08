"use client";

import { useState } from "react";
import { CheckCircle2, History, Inbox, Landmark, Tag, XCircle } from "lucide-react";
import Button from "@/components/ui/button";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableRow,
  DataTableTh,
  StatusBadge,
} from "@/components/table";
import notify from "@/lib/sweetalert";
import {
  appendAuditLog,
  useAdminStore,
} from "@/data/admin-dashboard-store";
import { markSidebarTaskCompletedMock } from "@/features/admin/api";
import { refreshSidebarCounts } from "@/features/admin/sidebar-counts-context";

export default function EoRekeningView() {
  const { data, update } = useAdminStore();
  const [activeTab, setActiveTab] = useState("rekening");
  const [rejectBankEo, setRejectBankEo] = useState(null);
  const [rejectBankReason, setRejectBankReason] = useState("");

  const organizers = data.organizers || [];

  const pendingBanks = organizers.filter(
    (o) => o.rekening?.status === "MENUNGGU_VERIFIKASI"
  );
  const pendingNameChanges = organizers.filter((o) => Boolean(o.namaPengajuan));
  const allBankHistory = organizers
    .flatMap((o) =>
      (o.rekeningHistory || []).map((h) => ({ ...h, eoName: o.name }))
    )
    .slice(0, 20);

  const nowLabel = () =>
    new Date().toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const handleApproveBank = async (eo) => {
    const ok = await notify.confirm({
      title: "Verifikasi Rekening Pencairan?",
      text: `Setujui rekening ${eo.rekening.namaBank} (${eo.rekening.nomorRekeningMasked}) a.n. ${eo.rekening.namaPemilik} untuk ${eo.name}?`,
      confirmText: "Ya, Verifikasi",
      cancelText: "Batal",
    });
    if (!ok) return;

    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              rekening: {
                ...item.rekening,
                status: "TERVERIFIKASI",
                rejectReason: "",
              },
              rekeningHistory: [
                {
                  id: `rh-${Date.now()}`,
                  actor: "Super Administrator",
                  namaBank: item.rekening.namaBank,
                  last4: item.rekening.nomorRekeningMasked.slice(-4),
                  catatan: "Rekening diverifikasi & kunci pencairan dibuka",
                  createdAt: nowLabel(),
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
    markSidebarTaskCompletedMock("eoRekening");
    refreshSidebarCounts();
    notify.success(`Rekening pencairan ${eo.name} berhasil diverifikasi.`);
  };

  const handleConfirmRejectBank = (e) => {
    e.preventDefault();
    if (!rejectBankEo) return;
    const reason = rejectBankReason.trim();
    if (!reason) {
      notify.error("Masukkan alasan penolakan rekening terlebih dahulu.");
      return;
    }

    const eo = rejectBankEo;
    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              rekening: {
                ...item.rekening,
                status: "BELUM_DIVERIFIKASI",
                rejectReason: reason,
              },
              rekeningHistory: [
                {
                  id: `rh-${Date.now()}`,
                  actor: "Super Administrator",
                  namaBank: item.rekening.namaBank,
                  last4: item.rekening.nomorRekeningMasked.slice(-4),
                  catatan: `Ditolak: ${reason}`,
                  createdAt: nowLabel(),
                },
                ...(item.rekeningHistory || []),
              ],
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "TOLAK_REKENING",
        entity: "RekeningPenyelenggara",
        target: eo.name,
        detail: `Menolak verifikasi rekening ${eo.name}: ${reason}`,
      }),
    }));

    markSidebarTaskCompletedMock("eoRekening");
    refreshSidebarCounts();
    setRejectBankEo(null);
    setRejectBankReason("");
    notify.warning(`Pengajuan rekening ${eo.name} ditolak.`);
  };

  const handleApproveNameChange = async (eo) => {
    const ok = await notify.confirm({
      title: "Setujui Perubahan Nama EO?",
      text: `Nama penyelenggara akan berubah dari "${eo.name}" menjadi "${eo.namaPengajuan}".`,
      confirmText: "Ya, Setujui",
      cancelText: "Batal",
    });
    if (!ok) return;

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
    markSidebarTaskCompletedMock("eoRekening");
    refreshSidebarCounts();
    notify.success(`Nama EO diubah menjadi "${newName}".`);
  };

  const handleRejectNameChange = async (eo) => {
    const ok = await notify.confirm({
      title: "Tolak Pengajuan Ganti Nama?",
      text: `Permintaan ubah nama menjadi "${eo.namaPengajuan}" akan ditolak dan nama lama "${eo.name}" tetap digunakan.`,
      confirmText: "Tolak",
      cancelText: "Batal",
      danger: true,
    });
    if (!ok) return;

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
    markSidebarTaskCompletedMock("eoRekening");
    refreshSidebarCounts();
    notify.warning(`Pengajuan ganti nama "${proposed}" ditolak.`);
  };

  const tabs = [
    {
      id: "rekening",
      label: "Verifikasi Rekening",
      count: pendingBanks.length,
      icon: Landmark,
    },
    {
      id: "nama",
      label: "Perubahan Nama EO",
      count: pendingNameChanges.length,
      icon: Tag,
    },
    {
      id: "riwayat",
      label: "Riwayat Rekening",
      count: allBankHistory.length,
      icon: History,
    },
  ];

  return (
    <section aria-label="Rekening dan Perubahan Nama EO" className="space-y-4">
      {/* Tab Sub-Antrean */}
      <div
        role="tablist"
        aria-label="Kategori rekening dan nama EO"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200/90 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          const TabIcon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer ${
                isSelected
                  ? "bg-brand-700 text-white shadow-2xs"
                  : "border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-950"
              }`}
            >
              <TabIcon aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: VERIFIKASI REKENING */}
      {activeTab === "rekening" && (
        <DataTable
          caption="Antrean verifikasi rekening pencairan penyelenggara"
          tableClassName="min-w-170"
        >
          <DataTableHead>
            <tr>
              <DataTableTh stickyLeft className="px-4">
                Organisasi
              </DataTableTh>
              <DataTableTh>Bank &amp; Nomor Rekening</DataTableTh>
              <DataTableTh>Nama Pemilik</DataTableTh>
              <DataTableTh>Status</DataTableTh>
              <DataTableTh align="right" className="px-4">
                Aksi
              </DataTableTh>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {pendingBanks.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-14 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                      <Inbox className="h-5 w-5" />
                    </span>
                    <p className="text-sm font-bold text-slate-900">
                      Tidak ada rekening yang menunggu verifikasi.
                    </p>
                    <p className="text-xs text-slate-600">
                      Seluruh rekening pencairan EO yang diajukan sudah diproses.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              pendingBanks.map((eo) => (
                <DataTableRow key={eo.id}>
                  <DataTableCell stickyLeft className="max-w-52 px-4">
                    <p className="truncate font-bold text-slate-900">{eo.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-600">
                      PIC: {eo.picName}
                    </p>
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap">
                    <p className="font-bold text-slate-900">
                      {eo.rekening.namaBank}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                      {eo.rekening.nomorRekeningMasked}
                    </p>
                  </DataTableCell>
                  <DataTableCell className="font-medium text-slate-800">
                    {eo.rekening.namaPemilik}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap">
                    <StatusBadge label="Menunggu verifikasi" tone="warning" />
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        rounded="lg"
                        onClick={() => {
                          setRejectBankEo(eo);
                          setRejectBankReason("");
                        }}
                        leftIcon={<XCircle className="h-3.5 w-3.5" />}
                        className="h-8 border-rose-200 px-2.5 text-xs text-rose-700 hover:bg-rose-50 hover:translate-y-0"
                      >
                        Tolak
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        rounded="lg"
                        onClick={() => handleApproveBank(eo)}
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        className="h-8 bg-emerald-600 px-3 text-xs text-white hover:bg-emerald-700 hover:translate-y-0"
                      >
                        Verifikasi
                      </Button>
                    </div>
                  </DataTableCell>
                </DataTableRow>
              ))
            )}
          </DataTableBody>
        </DataTable>
      )}

      {/* TAB 2: PERUBAHAN NAMA EO */}
      {activeTab === "nama" && (
        <DataTable
          caption="Antrean pengajuan perubahan nama penyelenggara"
          tableClassName="min-w-170"
        >
          <DataTableHead>
            <tr>
              <DataTableTh stickyLeft className="px-4">
                Nama Saat Ini
              </DataTableTh>
              <DataTableTh>Nama Baru Diajukan</DataTableTh>
              <DataTableTh>PIC</DataTableTh>
              <DataTableTh>Status</DataTableTh>
              <DataTableTh align="right" className="px-4">
                Aksi
              </DataTableTh>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {pendingNameChanges.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-14 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                      <Inbox className="h-5 w-5" />
                    </span>
                    <p className="text-sm font-bold text-slate-900">
                      Tidak ada pengajuan perubahan nama EO.
                    </p>
                    <p className="text-xs text-slate-600">
                      Permohonan ubah nama dari penyelenggara terverifikasi akan tampil di sini.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              pendingNameChanges.map((eo) => (
                <DataTableRow key={eo.id}>
                  <DataTableCell stickyLeft className="max-w-52 px-4">
                    <p className="truncate font-bold text-slate-900">{eo.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-600">
                      {eo.city}
                    </p>
                  </DataTableCell>
                  <DataTableCell className="font-extrabold text-brand-800">
                    {eo.namaPengajuan}
                  </DataTableCell>
                  <DataTableCell className="font-medium text-slate-800">
                    {eo.picName}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap">
                    <StatusBadge label="Menunggu persetujuan" tone="warning" />
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        rounded="lg"
                        onClick={() => handleRejectNameChange(eo)}
                        leftIcon={<XCircle className="h-3.5 w-3.5" />}
                        className="h-8 border-rose-200 px-2.5 text-xs text-rose-700 hover:bg-rose-50 hover:translate-y-0"
                      >
                        Tolak
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        rounded="lg"
                        onClick={() => handleApproveNameChange(eo)}
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        className="h-8 bg-emerald-600 px-3 text-xs text-white hover:bg-emerald-700 hover:translate-y-0"
                      >
                        Setujui
                      </Button>
                    </div>
                  </DataTableCell>
                </DataTableRow>
              ))
            )}
          </DataTableBody>
        </DataTable>
      )}

      {/* TAB 3: RIWAYAT PERUBAHAN REKENING */}
      {activeTab === "riwayat" && (
        <DataTable
          caption="Riwayat verifikasi dan perubahan rekening pencairan EO"
          tableClassName="min-w-170"
        >
          <DataTableHead>
            <tr>
              <DataTableTh stickyLeft className="px-4">
                Organisasi
              </DataTableTh>
              <DataTableTh>Rekening</DataTableTh>
              <DataTableTh>Catatan Aktivitas</DataTableTh>
              <DataTableTh>Pelaksana</DataTableTh>
              <DataTableTh align="right" className="px-4">
                Waktu
              </DataTableTh>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {allBankHistory.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-xs text-slate-600">
                  Belum ada riwayat perubahan rekening tercatat.
                </td>
              </tr>
            ) : (
              allBankHistory.map((item) => (
                <DataTableRow key={item.id}>
                  <DataTableCell stickyLeft className="px-4 font-bold text-slate-900">
                    {item.eoName}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap font-medium text-slate-800">
                    {item.namaBank}{" "}
                    <span className="font-mono text-slate-600">
                      (•••• {item.last4})
                    </span>
                  </DataTableCell>
                  <DataTableCell className="text-slate-700">
                    {item.catatan}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap font-medium text-slate-700">
                    {item.actor}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap px-4 text-right text-slate-600 tabular-nums">
                    {item.createdAt}
                  </DataTableCell>
                </DataTableRow>
              ))
            )}
          </DataTableBody>
        </DataTable>
      )}

      {/* Modal Alasan Tolak Rekening */}
      {rejectBankEo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setRejectBankEo(null)}
        >
          <form
            onSubmit={handleConfirmRejectBank}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Tolak Rekening: {rejectBankEo.name}
            </h3>
            <p className="text-xs text-slate-600">
              Jelaskan ketidaksesuaian rekening agar penyelenggara dapat
              memperbaikinya di profil organisasi.
            </p>
            <textarea
              rows={3}
              required
              value={rejectBankReason}
              onChange={(e) => setRejectBankReason(e.target.value)}
              placeholder="Contoh: Nama pemilik rekening tidak sesuai dengan KTP PIC atau akta badan usaha."
              className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={() => setRejectBankEo(null)}
              >
                Batal
              </Button>
              <Button type="submit" variant="danger" size="sm" rounded="xl">
                Tolak Rekening
              </Button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
