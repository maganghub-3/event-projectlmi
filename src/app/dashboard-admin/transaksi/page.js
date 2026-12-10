"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  appendAuditLog,
  downloadCsv,
  formatRupiah,
  useAdminStore,
} from "@/data/admin-dashboard-store";

const TX_STATUS = {
  DIBAYAR: { label: "Lunas", cls: "bg-emerald-100 text-emerald-800" },
  MENUNGGU: { label: "Menunggu", cls: "bg-amber-100 text-amber-800" },
  KEDALUWARSA: { label: "Kedaluwarsa", cls: "bg-slate-200 text-slate-600" },
  DIBATALKAN: { label: "Dibatalkan", cls: "bg-rose-100 text-rose-700" },
};

const REFUND_STATUS = {
  DIAJUKAN: { label: "Diajukan", cls: "bg-amber-100 text-amber-800" },
  DIPROSES: { label: "Diproses", cls: "bg-brand-100 text-brand-700" },
  DISETUJUI: { label: "Disetujui", cls: "bg-emerald-100 text-emerald-800" },
  DITOLAK: { label: "Ditolak", cls: "bg-rose-100 text-rose-700" },
};

function AdminTransactionsContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "refund" ? "refund" : "transaksi";
  const { data, update } = useAdminStore();

  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [methodFilter, setMethodFilter] = useState("ALL");

  const transactions = data.transactions || [];
  const refunds = data.refunds || [];
  const pendingRefundCount = refunds.filter((r) => r.status === "DIAJUKAN").length;

  const filteredTx = transactions.filter((tx) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      tx.id.toLowerCase().includes(q) ||
      tx.buyer.toLowerCase().includes(q) ||
      tx.email.toLowerCase().includes(q) ||
      tx.event.toLowerCase().includes(q);
    const matchStatus = statusFilter === "ALL" || tx.status === statusFilter;
    const matchMethod = methodFilter === "ALL" || tx.paymentMethod === methodFilter;
    return matchQuery && matchStatus && matchMethod;
  });

  const handleExportTx = () => {
    downloadCsv(
      "transaksi-lmi-event.csv",
      ["ID", "Tanggal", "Pembeli", "Email", "Event", "EO", "Tiket", "Subtotal", "Biaya Platform", "Infaq", "Total", "Metode", "Status"],
      filteredTx.map((t) => [
        t.id,
        t.date,
        t.buyer,
        t.email,
        t.event,
        t.organizer,
        t.ticketsCount,
        t.subtotal,
        t.platformFee,
        t.infaq,
        t.total,
        t.paymentMethod,
        t.status,
      ])
    );
    notify.success("Data transaksi berhasil diekspor ke CSV.");
  };

  const handleUpdateRefund = async (refund, nextStatus) => {
    const labelMap = {
      DIPROSES: "Tandai Refund Diproses?",
      DISETUJUI: "Setujui Pengajuan Refund?",
      DITOLAK: "Tolak Pengajuan Refund?",
    };
    const confirmed = await notify.confirm({
      title: labelMap[nextStatus],
      text: `Permintaan ${refund.id} (${refund.buyer}) senilai ${formatRupiah(refund.amount)} untuk "${refund.event}".`,
      confirmText: "Ya, Lanjutkan",
      cancelText: "Batal",
      danger: nextStatus === "DITOLAK",
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      refunds: prev.refunds.map((item) =>
        item.id === refund.id ? { ...item, status: nextStatus } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: `REFUND_${nextStatus}`,
        entity: "PengajuanRefund",
        target: `${refund.id} (${refund.buyer})`,
        detail: `Status refund senilai ${formatRupiah(refund.amount)} diubah menjadi ${nextStatus}.`,
      }),
    }));
    notify.success(`Status refund ${refund.id} diperbarui menjadi ${nextStatus}.`);
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="grid grid-cols-2 sm:inline-flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab("transaksi")}
            className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === "transaksi"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="sm:hidden">Transaksi</span>
            <span className="hidden sm:inline">Semua Transaksi</span>
            <span
              className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                tab === "transaksi" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {transactions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("refund")}
            className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === "refund"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span className="sm:hidden">Refund</span>
            <span className="hidden sm:inline">Pengajuan Refund</span>
            <span
              className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                tab === "refund"
                  ? "bg-white/20 text-white"
                  : pendingRefundCount > 0
                  ? "bg-rose-100 text-rose-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {pendingRefundCount > 0 ? `${pendingRefundCount} Baru` : refunds.length}
            </span>
          </button>
        </div>

        {tab === "transaksi" && (
          <Button
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={handleExportTx}
            className="w-full sm:w-auto justify-center"
          >
            Export CSV
          </Button>
        )}
      </div>

      {/* TAB 1: SEMUA TRANSAKSI */}
      {tab === "transaksi" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full md:w-80">
              <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID pesanan, pembeli, event..."
                className="bg-transparent text-xs outline-none w-full text-slate-800 placeholder-slate-400 font-medium"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
              <FormSelect
                name="txMethodFilter"
                value={methodFilter}
                onValueChange={setMethodFilter}
                className="w-full sm:w-40"
                options={[
                  { value: "ALL", label: "Semua Metode" },
                  { value: "QRIS", label: "QRIS" },
                  { value: "VA", label: "Virtual Account" },
                  { value: "EWALLET", label: "E-Wallet" },
                ]}
              />
              <FormSelect
                name="txStatusFilter"
                value={statusFilter}
                onValueChange={setStatusFilter}
                className="w-full sm:w-44"
                options={[
                  { value: "ALL", label: "Semua Status" },
                  { value: "DIBAYAR", label: "Lunas" },
                  { value: "MENUNGGU", label: "Menunggu" },
                  { value: "DIBATALKAN", label: "Dibatalkan" },
                ]}
              />
            </div>
          </div>

          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="pb-3 font-bold">ID & Tanggal</th>
                  <th className="pb-3 font-bold">Pembeli</th>
                  <th className="pb-3 font-bold">Event & EO</th>
                  <th className="pb-3 font-bold">Tiket + Biaya</th>
                  <th className="pb-3 font-bold">Infaq</th>
                  <th className="pb-3 font-bold">Total Bayar</th>
                  <th className="pb-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTx.map((tx) => {
                  const badge = TX_STATUS[tx.status] || TX_STATUS.MENUNGGU;
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 whitespace-nowrap">
                        <p className="font-mono font-bold text-brand-600">{tx.id}</p>
                        <p className="text-[11px] text-slate-400">{tx.date} • {tx.paymentMethod}</p>
                      </td>
                      <td className="py-3.5">
                        <p className="font-bold text-slate-900">{tx.buyer}</p>
                        <p className="text-[11px] text-slate-400">{tx.email}</p>
                      </td>
                      <td className="py-3.5 max-w-55">
                        <p className="font-semibold text-slate-800 truncate" title={tx.event}>{tx.event}</p>
                        <p className="text-[11px] text-slate-400">{tx.organizer} • {tx.ticketsCount} tiket</p>
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <p className="text-slate-700 font-semibold">{formatRupiah(tx.subtotal)}</p>
                        <p className="text-[10px] text-slate-400">Admin: {formatRupiah(tx.platformFee)}</p>
                      </td>
                      <td className="py-3.5 whitespace-nowrap font-bold text-amber-700">
                        {tx.infaq > 0 ? formatRupiah(tx.infaq) : "-"}
                      </td>
                      <td className="py-3.5 whitespace-nowrap font-extrabold text-slate-900">
                        {formatRupiah(tx.total)}
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: PENGAJUAN REFUND */}
      {tab === "refund" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Pengajuan Refund Pembeli</h2>
            <p className="text-xs text-slate-500">
              Verifikasi alasan pembatalan sesuai kebijakan refund masing-masing event sebelum menyetujui.
            </p>
          </div>

          <div className="space-y-3">
            {refunds.map((refund) => {
              const badge = REFUND_STATUS[refund.status] || REFUND_STATUS.DIAJUKAN;
              return (
                <div
                  key={refund.id}
                  className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-white transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-brand-600">{refund.id}</span>
                      <span className="text-[11px] text-slate-400">Pesanan {refund.orderId}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-slate-900">
                      {refund.buyer} <span className="font-normal text-slate-500 text-xs">({refund.email})</span>
                    </p>
                    <p className="text-xs text-slate-700">
                      Event: <strong>{refund.event}</strong> • Nominal:{" "}
                      <strong className="text-slate-900">{formatRupiah(refund.amount)}</strong>
                    </p>
                    <p className="text-xs text-slate-600 bg-white border border-slate-200/80 rounded-xl px-3 py-2">
                      Alasan: {refund.reason}
                    </p>
                    <p className="text-[11px] text-slate-400">Diajukan pada {refund.submittedAt}</p>
                  </div>

                  {(refund.status === "DIAJUKAN" || refund.status === "DIPROSES") && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {refund.status === "DIAJUKAN" && (
                        <button
                          type="button"
                          onClick={() => handleUpdateRefund(refund, "DIPROSES")}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition"
                        >
                          Proses
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleUpdateRefund(refund, "DITOLAK")}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateRefund(refund, "DISETUJUI")}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
                      >
                        Setujui Refund
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default function AdminTransactionsPage() {
  return (
    <Suspense fallback={null}>
      <AdminTransactionsContent />
    </Suspense>
  );
}
