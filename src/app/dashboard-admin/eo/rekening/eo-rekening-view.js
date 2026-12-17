"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Inbox,
  Landmark,
  RefreshCw,
  Tag,
  XCircle,
} from "lucide-react";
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
import { maskBankNumber } from "@/lib/organizer-profile-config";
import {
  formatIndonesianDateTime,
  getPengajuanPerubahanList,
  reviewPengajuanPerubahan,
} from "@/features/organizers/api";
import { refreshSidebarCounts } from "@/features/admin/sidebar-counts-context";

function hasBankChanges(dataDiajukan = {}) {
  return Boolean(
    dataDiajukan?.namaBank ||
      dataDiajukan?.nomorRekening ||
      dataDiajukan?.namaPemilikRekening
  );
}

function hasNameChange(dataDiajukan = {}) {
  return Boolean(dataDiajukan?.nama);
}

function summarizeChange(item) {
  const proposed = item?.dataDiajukan || {};
  const parts = [];
  if (proposed.nama) {
    const oldName = item?.dataLama?.nama || item?.penyelenggara?.nama || "-";
    parts.push(`Nama EO: ${oldName} → ${proposed.nama}`);
  }
  if (hasBankChanges(proposed)) {
    const bankLabel = [
      proposed.namaBank || item?.dataLama?.namaBank,
      proposed.nomorRekening ? maskBankNumber(proposed.nomorRekening) : null,
      proposed.namaPemilikRekening
        ? `a.n. ${proposed.namaPemilikRekening}`
        : null,
    ]
      .filter(Boolean)
      .join(" · ");
    parts.push(`Rekening: ${bankLabel}`);
  }
  return parts.join(" | ") || "Perubahan profil sensitif";
}

export default function EoRekeningView() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("rekening");
  const [processingId, setProcessingId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [revealedId, setRevealedId] = useState(null);
  const revealTimerRef = useRef(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await getPengajuanPerubahanList();
      setRequests(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(
        err?.message || "Gagal memuat daftar pengajuan perubahan penyelenggara."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getPengajuanPerubahanList()
      .then((list) => {
        if (!active) return;
        setRequests(Array.isArray(list) ? list : []);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.message ||
            "Gagal memuat daftar pengajuan perubahan penyelenggara."
        );
        setLoading(false);
      });
    return () => {
      active = false;
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    };
  }, []);

  const toggleRevealBank = (id) => {
    if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    if (revealedId === id) {
      setRevealedId(null);
      return;
    }
    setRevealedId(id);
    revealTimerRef.current = setTimeout(() => setRevealedId(null), 30000);
  };

  const pendingBanks = useMemo(
    () =>
      requests.filter(
        (item) =>
          item.status === "MENUNGGU" && hasBankChanges(item.dataDiajukan)
      ),
    [requests]
  );

  const pendingNameChanges = useMemo(
    () =>
      requests.filter(
        (item) => item.status === "MENUNGGU" && hasNameChange(item.dataDiajukan)
      ),
    [requests]
  );

  const historyItems = useMemo(
    () => requests.filter((item) => item.status !== "MENUNGGU"),
    [requests]
  );

  const handleApprove = async (item, kind) => {
    const eoName = item.penyelenggara?.nama || item.dataLama?.nama || "EO";
    const proposed = item.dataDiajukan || {};
    const title =
      kind === "nama"
        ? "Setujui Perubahan Nama EO?"
        : "Setujui Perubahan Rekening Pencairan?";
    const text =
      kind === "nama"
        ? `Nama penyelenggara akan berubah dari "${eoName}" menjadi "${proposed.nama}".`
        : `Setujui rekening ${proposed.namaBank || "-"} (${maskBankNumber(proposed.nomorRekening)}) a.n. ${proposed.namaPemilikRekening || "-"} untuk ${eoName}?`;

    const ok = await notify.confirm({
      title,
      text,
      confirmText: "Ya, Setujui",
      cancelText: "Batal",
    });
    if (!ok) return;

    setProcessingId(item.id);
    try {
      const res = await reviewPengajuanPerubahan(item.id, {
        status: "DISETUJUI",
      });
      await loadRequests();
      refreshSidebarCounts();
      notify.success(
        res?.message ||
          `Pengajuan perubahan untuk ${eoName} berhasil disetujui.`
      );
    } catch (err) {
      notify.error(err?.message || "Gagal menyetujui pengajuan perubahan.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (!reason) {
      notify.error("Masukkan alasan penolakan terlebih dahulu.");
      return;
    }

    const eoName =
      rejectTarget.penyelenggara?.nama || rejectTarget.dataLama?.nama || "EO";
    setProcessingId(rejectTarget.id);
    try {
      const res = await reviewPengajuanPerubahan(rejectTarget.id, {
        status: "DITOLAK",
        catatanAdmin: reason,
      });
      setRejectTarget(null);
      setRejectReason("");
      await loadRequests();
      refreshSidebarCounts();
      notify.warning(
        res?.message || `Pengajuan perubahan ${eoName} telah ditolak.`
      );
    } catch (err) {
      notify.error(err?.message || "Gagal menolak pengajuan perubahan.");
    } finally {
      setProcessingId(null);
    }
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
      label: "Riwayat Pengajuan",
      count: historyItems.length,
      icon: History,
    },
  ];

  return (
    <section aria-label="Rekening dan Perubahan Nama EO" className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="lg"
            onClick={loadRequests}
          >
            Muat ulang
          </Button>
        </div>
      )}

      {/* Tab Sub-Antrean */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 pb-3">
        <div
          role="tablist"
          aria-label="Kategori rekening dan nama EO"
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible"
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

        <Button
          type="button"
          variant="outline"
          size="sm"
          rounded="xl"
          onClick={loadRequests}
          isLoading={loading}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          className="h-9"
        >
          Segarkan
        </Button>
      </div>

      {/* TAB 1: VERIFIKASI REKENING */}
      {activeTab === "rekening" && (
        <DataTable
          caption="Antrean verifikasi perubahan rekening pencairan penyelenggara"
          tableClassName="min-w-170"
        >
          <DataTableHead>
            <tr>
              <DataTableTh stickyLeft className="px-4">
                Organisasi
              </DataTableTh>
              <DataTableTh>Bank &amp; Nomor Rekening Baru</DataTableTh>
              <DataTableTh>Nama Pemilik</DataTableTh>
              <DataTableTh>Diajukan</DataTableTh>
              <DataTableTh align="right" className="px-4">
                Aksi
              </DataTableTh>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-xs text-slate-500">
                  Memuat antrean pengajuan rekening...
                </td>
              </tr>
            ) : pendingBanks.length === 0 ? (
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
                      Seluruh pengajuan perubahan rekening pencairan EO sudah diproses.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              pendingBanks.map((item) => {
                const proposed = item.dataDiajukan || {};
                const oldData = item.dataLama || {};
                const isRevealed = revealedId === item.id;
                const displayNumber = isRevealed
                  ? proposed.nomorRekening || "-"
                  : maskBankNumber(proposed.nomorRekening);
                const busy = processingId === item.id;
                return (
                  <DataTableRow key={item.id}>
                    <DataTableCell stickyLeft className="max-w-52 px-4">
                      <p className="truncate font-bold text-slate-900">
                        {item.penyelenggara?.nama || oldData.nama || "Penyelenggara"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-600">
                        Pengaju: {item.pengaju?.nama || item.pengaju?.email || "-"}
                      </p>
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap">
                      <p className="font-bold text-slate-900">
                        {proposed.namaBank || oldData.namaBank || "-"}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-slate-700">
                          {displayNumber}
                        </span>
                        {proposed.nomorRekening && (
                          <button
                            type="button"
                            onClick={() => toggleRevealBank(item.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title={isRevealed ? "Sembunyikan nomor" : "Lihat nomor selama 30 detik"}
                          >
                            {isRevealed ? (
                              <EyeOff className="h-3 w-3" />
                            ) : (
                              <Eye className="h-3 w-3" />
                            )}
                            <span>{isRevealed ? "Tutup" : "Lihat"}</span>
                          </button>
                        )}
                      </div>
                      {oldData.nomorRekening && (
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          Sebelumnya: {oldData.namaBank || "-"} ({maskBankNumber(oldData.nomorRekening)})
                        </p>
                      )}
                    </DataTableCell>
                    <DataTableCell className="font-medium text-slate-800">
                      {proposed.namaPemilikRekening || oldData.namaPemilikRekening || "-"}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap text-xs text-slate-600">
                      {formatIndonesianDateTime(item.dibuatPada)}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          rounded="lg"
                          disabled={busy}
                          onClick={() => {
                            setRejectTarget(item);
                            setRejectReason("");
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
                          isLoading={busy}
                          onClick={() => handleApprove(item, "rekening")}
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          className="h-8 bg-emerald-600 px-3 text-xs text-white hover:bg-emerald-700 hover:translate-y-0"
                        >
                          Setujui
                        </Button>
                      </div>
                    </DataTableCell>
                  </DataTableRow>
                );
              })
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
              <DataTableTh>Pengaju (PIC)</DataTableTh>
              <DataTableTh>Diajukan</DataTableTh>
              <DataTableTh align="right" className="px-4">
                Aksi
              </DataTableTh>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-xs text-slate-500">
                  Memuat antrean pengajuan perubahan nama EO...
                </td>
              </tr>
            ) : pendingNameChanges.length === 0 ? (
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
              pendingNameChanges.map((item) => {
                const busy = processingId === item.id;
                return (
                  <DataTableRow key={item.id}>
                    <DataTableCell stickyLeft className="max-w-52 px-4">
                      <p className="truncate font-bold text-slate-900">
                        {item.penyelenggara?.nama || item.dataLama?.nama || "-"}
                      </p>
                    </DataTableCell>
                    <DataTableCell className="font-extrabold text-brand-800">
                      {item.dataDiajukan?.nama}
                    </DataTableCell>
                    <DataTableCell className="font-medium text-slate-800">
                      {item.pengaju?.nama || item.pengaju?.email || "-"}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap text-xs text-slate-600">
                      {formatIndonesianDateTime(item.dibuatPada)}
                    </DataTableCell>
                    <DataTableCell className="whitespace-nowrap px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          rounded="lg"
                          disabled={busy}
                          onClick={() => {
                            setRejectTarget(item);
                            setRejectReason("");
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
                          isLoading={busy}
                          onClick={() => handleApprove(item, "nama")}
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          className="h-8 bg-emerald-600 px-3 text-xs text-white hover:bg-emerald-700 hover:translate-y-0"
                        >
                          Setujui
                        </Button>
                      </div>
                    </DataTableCell>
                  </DataTableRow>
                );
              })
            )}
          </DataTableBody>
        </DataTable>
      )}

      {/* TAB 3: RIWAYAT PENGAJUAN */}
      {activeTab === "riwayat" && (
        <DataTable
          caption="Riwayat pengajuan perubahan nama dan rekening pencairan EO"
          tableClassName="min-w-170"
        >
          <DataTableHead>
            <tr>
              <DataTableTh stickyLeft className="px-4">
                Organisasi
              </DataTableTh>
              <DataTableTh>Ringkasan Perubahan</DataTableTh>
              <DataTableTh>Status</DataTableTh>
              <DataTableTh>Catatan Admin</DataTableTh>
              <DataTableTh align="right" className="px-4">
                Diperbarui
              </DataTableTh>
            </tr>
          </DataTableHead>
          <DataTableBody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-xs text-slate-500">
                  Memuat riwayat pengajuan...
                </td>
              </tr>
            ) : historyItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-xs text-slate-600">
                  Belum ada riwayat pengajuan perubahan yang selesai diproses.
                </td>
              </tr>
            ) : (
              historyItems.map((item) => (
                <DataTableRow key={item.id}>
                  <DataTableCell stickyLeft className="px-4 font-bold text-slate-900">
                    {item.penyelenggara?.nama || item.dataLama?.nama || "-"}
                  </DataTableCell>
                  <DataTableCell className="text-xs font-medium text-slate-800">
                    {summarizeChange(item)}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap">
                    <StatusBadge
                      label={item.status === "DISETUJUI" ? "Disetujui" : "Ditolak"}
                      tone={item.status === "DISETUJUI" ? "success" : "danger"}
                    />
                  </DataTableCell>
                  <DataTableCell className="text-xs text-slate-600">
                    {item.catatanAdmin || "-"}
                    {item.verifikator?.nama ? (
                      <span className="mt-0.5 block text-[10px] text-slate-400">
                        oleh {item.verifikator.nama}
                      </span>
                    ) : null}
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap px-4 text-right text-xs text-slate-600 tabular-nums">
                    {formatIndonesianDateTime(item.diperbaruiPada || item.dibuatPada)}
                  </DataTableCell>
                </DataTableRow>
              ))
            )}
          </DataTableBody>
        </DataTable>
      )}

      {/* Modal Alasan Tolak Pengajuan */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setRejectTarget(null)}
        >
          <form
            onSubmit={handleConfirmReject}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Tolak Pengajuan:{" "}
              {rejectTarget.penyelenggara?.nama || rejectTarget.dataLama?.nama || "EO"}
            </h3>
            <p className="text-xs text-slate-600">
              Jelaskan alasan penolakan agar penyelenggara melihat catatan Anda di tab
              Pengajuan Perubahan profil EO.
            </p>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Nama pemilik rekening tidak sesuai dengan KTP PIC atau akta badan usaha."
              className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={() => setRejectTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                rounded="xl"
                isLoading={processingId === rejectTarget.id}
              >
                Tolak Pengajuan
              </Button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
