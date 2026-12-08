"use client";

import { useState } from "react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import {
  appendAuditLog,
  downloadCsv,
  formatRupiah,
  useAdminStore,
} from "@/data/admin-dashboard-store";
import { AdminEventRevenueBarChart } from "../admin-charts";

const PAYOUT_BADGE = {
  MENUNGGU: { label: "Menunggu", cls: "bg-amber-100 text-amber-800" },
  DISETUJUI: { label: "Disetujui (Siap Transfer)", cls: "bg-brand-100 text-brand-700" },
  DICAIRKAN: { label: "Sudah Dicairkan", cls: "bg-emerald-100 text-emerald-800" },
  DITOLAK: { label: "Ditolak", cls: "bg-rose-100 text-rose-700" },
};

export default function AdminFinancePage() {
  const { data, update } = useAdminStore();
  const [tab, setTab] = useState("pencairan");

  const payouts = data.payouts || [];
  const events = data.events || [];
  const transactions = data.transactions || [];

  const totalGmv = events.reduce((acc, ev) => acc + (ev.revenue || 0), 0);
  const totalInfaq = events.reduce((acc, ev) => acc + (ev.infaqCollected || 0), 0);
  const totalPlatformFee = Math.round(totalGmv * ((data.settings?.platformFeeValue || 3.5) / 100));
  const pendingPayoutTotal = payouts
    .filter((p) => p.status === "MENUNGGU" || p.status === "DISETUJUI")
    .reduce((acc, p) => acc + (p.amount || 0), 0);

  const handlePayoutAction = async (payout, nextStatus) => {
    const titles = {
      DISETUJUI: "Setujui Pengajuan Pencairan?",
      DICAIRKAN: "Konfirmasi Dana Sudah Ditransfer?",
      DITOLAK: "Tolak Pengajuan Pencairan?",
    };
    const confirmed = await notify.confirm({
      title: titles[nextStatus],
      text: `${payout.id} • ${payout.organizerName} senilai ${formatRupiah(payout.amount)} ke ${payout.bankName} (${payout.accountMasked}).`,
      confirmText: "Ya, Konfirmasi",
      cancelText: "Batal",
      danger: nextStatus === "DITOLAK",
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      payouts: prev.payouts.map((item) =>
        item.id === payout.id ? { ...item, status: nextStatus } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: `PENCAIRAN_${nextStatus}`,
        entity: "PenarikanDana",
        target: `${payout.id} (${payout.organizerName})`,
        detail: `Pencairan ${formatRupiah(payout.amount)} ke ${payout.bankName} ${payout.accountMasked} diubah menjadi ${nextStatus}.`,
      }),
    }));
    notify.success(`Status pencairan ${payout.id} diperbarui menjadi ${nextStatus}.`);
  };

  const handleExportFinance = () => {
    downloadCsv(
      "rekap-keuangan-infaq-lmi.csv",
      ["Event", "Penyelenggara", "Tiket Terjual", "GMV Tiket", "Estimasi Biaya Platform", "Infaq Kebaikan Terkumpul"],
      events.map((ev) => [
        ev.title,
        ev.organizerName,
        ev.sold,
        ev.revenue,
        Math.round((ev.revenue || 0) * ((data.settings?.platformFeeValue || 3.5) / 100)),
        ev.infaqCollected || 0,
      ])
    );
    notify.success("Rekap keuangan & infaq berhasil diunduh.");
  };

  return (
    <div className="space-y-6">
      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total GMV Tiket</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{formatRupiah(totalGmv)}</p>
          <p className="text-[11px] text-slate-400 mt-1">Dari seluruh transaksi lunas</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Pendapatan Biaya Platform</p>
          <p className="text-2xl font-black text-brand-700 mt-1">{formatRupiah(totalPlatformFee)}</p>
          <p className="text-[11px] text-slate-400 mt-1">Tarif aktif {data.settings?.platformFeeValue || 3.5}%</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-amber-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Infaq Kebaikan Terkumpul</p>
          <p className="text-2xl font-black text-amber-700 mt-1">{formatRupiah(totalInfaq)}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            {transactions.filter((t) => t.infaq > 0 && t.status === "DIBAYAR").length} transaksi ber-infaq terbaru
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Antrean Pencairan EO</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{formatRupiah(pendingPayoutTotal)}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            {payouts.filter((p) => p.status === "MENUNGGU" || p.status === "DISETUJUI").length} pengajuan aktif
          </p>
        </div>
      </div>

      {/* Grafik Perbandingan Biaya Platform & Infaq per Event */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-extrabold text-slate-900">
            Perbandingan Biaya Platform &amp; Infaq Kebaikan per Event
          </h2>
          <p className="text-xs text-slate-500">
            Visualisasi kontribusi pendapatan platform dan donasi infaq dari 5 event teratas
          </p>
        </div>
        <AdminEventRevenueBarChart
          events={events}
          platformFeeRate={data.settings?.platformFeeValue || 3.5}
        />
      </section>

      {/* Tabs */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="grid grid-cols-2 sm:inline-flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab("pencairan")}
            className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold text-center leading-snug transition cursor-pointer ${
              tab === "pencairan"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="sm:hidden">Pencairan EO</span>
            <span className="hidden sm:inline">Antrean Pencairan Dana EO</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("rekap")}
            className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold text-center leading-snug transition cursor-pointer ${
              tab === "rekap"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="sm:hidden">Rekap Infaq</span>
            <span className="hidden sm:inline">Rekap Infaq &amp; Biaya Platform</span>
          </button>
        </div>

        <Button
          variant="outline"
          size="sm"
          rounded="xl"
          onClick={handleExportFinance}
          className="w-full sm:w-auto justify-center"
        >
          Export Rekap CSV
        </Button>
      </div>

      {/* TAB 1: PENCAIRAN DANA EO */}
      {tab === "pencairan" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Permohonan Pencairan Dana (Payout EO)</h2>
            <p className="text-xs text-slate-500">
              Alur pencairan: Menunggu -&gt; Disetujui -&gt; Sudah Dicairkan setelah bukti transfer bank diverifikasi.
            </p>
          </div>

          <div className="space-y-3">
            {payouts.map((payout) => {
              const badge = PAYOUT_BADGE[payout.status] || PAYOUT_BADGE.MENUNGGU;
              return (
                <div
                  key={payout.id}
                  className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-white transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-brand-600">{payout.id}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="text-[11px] text-slate-400">{payout.requestedAt}</span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {payout.organizerName} —{" "}
                      <span className="text-emerald-700">{formatRupiah(payout.amount)}</span>
                    </h3>
                    <p className="text-xs text-slate-600">
                      Tujuan: <strong>{payout.bankName}</strong> ({payout.accountMasked}) a.n.{" "}
                      <strong>{payout.accountHolder}</strong>
                    </p>
                    {payout.note && (
                      <p className="text-[11px] text-slate-500">Catatan EO: {payout.note}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {payout.status === "MENUNGGU" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePayoutAction(payout, "DITOLAK")}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
                        >
                          Tolak
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePayoutAction(payout, "DISETUJUI")}
                          className="px-4 py-2 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white shadow-sm transition"
                        >
                          Setujui
                        </button>
                      </>
                    )}
                    {payout.status === "DISETUJUI" && (
                      <button
                        type="button"
                        onClick={() => handlePayoutAction(payout, "DICAIRKAN")}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
                      >
                        Tandai Sudah Dicairkan
                      </button>
                    )}
                    {payout.status === "DICAIRKAN" && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <Icon name="checkBadge" className="w-4 h-4" />
                        Selesai
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: REKAP INFAQ & BIAYA PLATFORM */}
      {tab === "rekap" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Rekap Pendapatan & Infaq per Event</h2>
            <p className="text-xs text-slate-500">
              Rincian kontribusi biaya layanan platform dan penghimpunan Infaq Kebaikan untuk setiap acara.
            </p>
          </div>

          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="pb-3 font-bold">Event</th>
                  <th className="pb-3 font-bold">Penyelenggara</th>
                  <th className="pb-3 font-bold">Tiket Terjual</th>
                  <th className="pb-3 font-bold">GMV Tiket</th>
                  <th className="pb-3 font-bold">Biaya Platform</th>
                  <th className="pb-3 font-bold">Infaq Terkumpul</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => {
                  const fee = Math.round((ev.revenue || 0) * ((data.settings?.platformFeeValue || 3.5) / 100));
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 font-bold text-slate-900">{ev.title}</td>
                      <td className="py-3.5 text-slate-600">{ev.organizerName}</td>
                      <td className="py-3.5 text-slate-700 font-semibold">{ev.sold.toLocaleString("id-ID")}</td>
                      <td className="py-3.5 font-bold text-slate-900">{formatRupiah(ev.revenue)}</td>
                      <td className="py-3.5 font-bold text-brand-700">{formatRupiah(fee)}</td>
                      <td className="py-3.5 font-extrabold text-amber-700">
                        {formatRupiah(ev.infaqCollected || 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
