"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import { downloadCsv, formatRupiah } from "@/data/admin-dashboard-store";
import { getAdminTransactionsData } from "@/features/admin/finance-api";

const TX_STATUS = {
  DIBAYAR: { label: "Lunas", cls: "bg-emerald-100 text-emerald-800" },
  MENUNGGU: { label: "Menunggu", cls: "bg-amber-100 text-amber-800" },
  KEDALUWARSA: { label: "Kedaluwarsa", cls: "bg-slate-200 text-slate-600" },
  DIBATALKAN: { label: "Dibatalkan", cls: "bg-rose-100 text-rose-700" },
};

const TICKET_STATUS = {
  VALID: { label: "Aktif", cls: "bg-emerald-100 text-emerald-800" },
  TERPAKAI: { label: "Sudah Check-in", cls: "bg-brand-100 text-brand-700" },
  DIBATALKAN: { label: "Dibatalkan", cls: "bg-rose-100 text-rose-700" },
};

function AdminTransactionsContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "tiket" ? "tiket" : "transaksi";

  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketStatusFilter, setTicketStatusFilter] = useState("ALL");

  const [reloadTick, setReloadTick] = useState(1);
  const [state, setState] = useState({
    loadedTick: 0,
    transactions: [],
    tickets: [],
    error: "",
  });

  useEffect(() => {
    let active = true;
    getAdminTransactionsData()
      .then((res) => {
        if (!active) return;
        setState({
          loadedTick: reloadTick,
          transactions: res.transactions,
          tickets: res.tickets,
          error: "",
        });
      })
      .catch((err) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loadedTick: reloadTick,
          error: err?.message || "Gagal memuat data transaksi dari server.",
        }));
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const loading = state.loadedTick !== reloadTick;
  const transactions = state.transactions;
  const tickets = state.tickets;

  const summary = useMemo(() => {
    const paid = transactions.filter((tx) => tx.status === "DIBAYAR");
    const pending = transactions.filter((tx) => tx.status === "MENUNGGU");
    const totalPaidVolume = paid.reduce((sum, tx) => sum + tx.total, 0);
    const totalInfaq = paid.reduce((sum, tx) => sum + tx.infaq, 0);
    return {
      totalCount: transactions.length,
      paidCount: paid.length,
      pendingCount: pending.length,
      totalPaidVolume,
      totalInfaq,
    };
  }, [transactions]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const matchQuery =
        !q ||
        tx.id.toLowerCase().includes(q) ||
        tx.buyer.toLowerCase().includes(q) ||
        tx.email.toLowerCase().includes(q) ||
        tx.event.toLowerCase().includes(q) ||
        tx.organizer.toLowerCase().includes(q);
      const matchStatus = statusFilter === "ALL" || tx.status === statusFilter;
      const matchMethod = methodFilter === "ALL" || tx.paymentMethod === methodFilter;
      return matchQuery && matchStatus && matchMethod;
    });
  }, [transactions, search, statusFilter, methodFilter]);

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchQuery =
        !q ||
        t.code.toLowerCase().includes(q) ||
        t.orderCode.toLowerCase().includes(q) ||
        t.holderName.toLowerCase().includes(q) ||
        t.buyerEmail.toLowerCase().includes(q) ||
        t.eventTitle.toLowerCase().includes(q) ||
        t.organizer.toLowerCase().includes(q);
      const matchStatus = ticketStatusFilter === "ALL" || t.status === ticketStatusFilter;
      return matchQuery && matchStatus;
    });
  }, [tickets, ticketSearch, ticketStatusFilter]);

  const handleExportTx = () => {
    if (!filteredTx.length) {
      notify.info("Belum ada data transaksi untuk diekspor.");
      return;
    }
    downloadCsv(
      "transaksi-lmi-event.csv",
      [
        "ID Pesanan",
        "Tanggal",
        "Pembeli",
        "Email",
        "Event",
        "Penyelenggara",
        "Tiket",
        "Subtotal",
        "Potongan",
        "Biaya Platform",
        "Infaq",
        "Total Bayar",
        "Metode",
        "Status",
      ],
      filteredTx.map((t) => [
        t.id,
        t.date,
        t.buyer,
        t.email,
        t.event,
        t.organizer,
        t.ticketsCount,
        t.subtotal,
        t.discount,
        t.platformFee,
        t.infaq,
        t.total,
        t.paymentMethodLabel,
        t.status,
      ])
    );
    notify.success("Data transaksi berhasil diekspor ke CSV.");
  };

  return (
    <div className="space-y-6">
      {/* KPI Ringkas */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Pesanan
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
            {summary.totalCount.toLocaleString("id-ID")}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {summary.paidCount} lunas • {summary.pendingCount} menunggu
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Volume Transaksi Lunas
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
            {formatRupiah(summary.totalPaidVolume)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Termasuk biaya admin &amp; infaq</p>
        </div>
        <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Infaq dari Transaksi
          </p>
          <p className="mt-1 text-2xl font-black text-amber-700 tabular-nums">
            {formatRupiah(summary.totalInfaq)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Dari seluruh pesanan lunas</p>
        </div>
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
            E-Ticket Diterbitkan
          </p>
          <p className="mt-1 text-2xl font-black text-brand-700 tabular-nums">
            {tickets.length.toLocaleString("id-ID")}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {tickets.filter((t) => t.status === "TERPAKAI").length} sudah check-in
          </p>
        </div>
      </div>

      {state.error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span>{state.error}</span>
          <Button
            variant="outline"
            size="sm"
            rounded="lg"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            Coba lagi
          </Button>
        </div>
      )}

      {/* Tabs & Aksi */}
      <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm sm:flex-row sm:items-center">
        <div className="grid grid-cols-2 gap-1.5 sm:inline-flex">
          <button
            type="button"
            onClick={() => setTab("transaksi")}
            className={`flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-bold transition sm:px-4 ${
              tab === "transaksi"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>Semua Transaksi</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums sm:px-2 ${
                tab === "transaksi"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {transactions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("tiket")}
            className={`flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-bold transition sm:px-4 ${
              tab === "tiket"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>E-Ticket Terbit</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums sm:px-2 ${
                tab === "tiket"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {tickets.length}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            rounded="xl"
            disabled={loading}
            onClick={() => setReloadTick((n) => n + 1)}
            className="flex-1 justify-center sm:flex-none"
          >
            {loading ? "Memuat..." : "Segarkan"}
          </Button>
          {tab === "transaksi" && (
            <Button
              variant="outline"
              size="sm"
              rounded="xl"
              onClick={handleExportTx}
              className="flex-1 justify-center sm:flex-none"
            >
              Export CSV
            </Button>
          )}
        </div>
      </div>

      {/* TAB 1: SEMUA TRANSAKSI */}
      {tab === "transaksi" && (
        <section className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition focus-within:border-brand-500 focus-within:bg-white md:w-80">
              <Icon name="search" className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode pesanan, pembeli, event, EO..."
                className="w-full bg-transparent text-xs font-medium text-slate-800 placeholder-slate-400 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <FormSelect
                name="txMethodFilter"
                value={methodFilter}
                onValueChange={setMethodFilter}
                className="w-full sm:w-44"
                options={[
                  { value: "ALL", label: "Semua Metode" },
                  { value: "QRIS", label: "QRIS" },
                  { value: "VA", label: "Virtual Account" },
                  { value: "EWALLET", label: "E-Wallet" },
                  { value: "KARTU_KREDIT", label: "Kartu Kredit" },
                  { value: "TUNAI", label: "Tunai" },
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
                  { value: "KEDALUWARSA", label: "Kedaluwarsa" },
                  { value: "DIBATALKAN", label: "Dibatalkan" },
                ]}
              />
            </div>
          </div>

          <div className="-mx-6 overflow-x-auto px-6">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4 font-bold">Kode &amp; Tanggal</th>
                  <th className="pb-3 pr-4 font-bold">Pembeli</th>
                  <th className="pb-3 pr-4 font-bold">Event &amp; EO</th>
                  <th className="pb-3 pr-4 font-bold">Tiket + Biaya</th>
                  <th className="pb-3 pr-4 font-bold">Infaq</th>
                  <th className="pb-3 pr-4 font-bold">Total Bayar</th>
                  <th className="pb-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                      Memuat daftar transaksi dari server...
                    </td>
                  </tr>
                ) : filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                      {transactions.length === 0
                        ? "Belum ada transaksi masuk di platform."
                        : "Tidak ada transaksi yang cocok dengan filter Anda."}
                    </td>
                  </tr>
                ) : (
                  filteredTx.map((tx) => {
                    const badge = TX_STATUS[tx.status] || TX_STATUS.MENUNGGU;
                    return (
                      <tr key={tx.id} className="transition-colors hover:bg-slate-50/70">
                        <td className="whitespace-nowrap py-3.5 pr-4">
                          <p className="font-mono font-bold text-brand-600">{tx.id}</p>
                          <p className="text-[11px] text-slate-400">
                            {tx.date} • {tx.paymentMethodLabel}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-slate-900">{tx.buyer}</p>
                          <p className="text-[11px] text-slate-400">{tx.email}</p>
                        </td>
                        <td className="max-w-56 py-3.5 pr-4">
                          <p className="truncate font-semibold text-slate-800" title={tx.event}>
                            {tx.event}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {tx.organizer} • {tx.ticketsCount} tiket
                          </p>
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-4">
                          <p className="font-semibold text-slate-700">
                            {formatRupiah(tx.netTicketAmount)}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            Admin: {formatRupiah(tx.platformFee)}
                            {tx.discount > 0 ? ` • Diskon ${formatRupiah(tx.discount)}` : ""}
                          </p>
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-4 font-bold text-amber-700">
                          {tx.infaq > 0 ? formatRupiah(tx.infaq) : "-"}
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-4 font-extrabold text-slate-900">
                          {formatRupiah(tx.total)}
                        </td>
                        <td className="whitespace-nowrap py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: E-TICKET TERBIT */}
      {tab === "tiket" && (
        <section className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition focus-within:border-brand-500 focus-within:bg-white md:w-80">
              <Icon name="search" className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                placeholder="Cari kode QR, pemegang, pesanan, event..."
                className="w-full bg-transparent text-xs font-medium text-slate-800 placeholder-slate-400 outline-none"
              />
            </div>

            <FormSelect
              name="ticketStatusFilter"
              value={ticketStatusFilter}
              onValueChange={setTicketStatusFilter}
              className="w-full sm:w-48"
              options={[
                { value: "ALL", label: "Semua Status Tiket" },
                { value: "VALID", label: "Aktif" },
                { value: "TERPAKAI", label: "Sudah Check-in" },
                { value: "DIBATALKAN", label: "Dibatalkan" },
              ]}
            />
          </div>

          <div className="-mx-6 overflow-x-auto px-6">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4 font-bold">Kode E-Ticket</th>
                  <th className="pb-3 pr-4 font-bold">Pemegang Tiket</th>
                  <th className="pb-3 pr-4 font-bold">Event &amp; EO</th>
                  <th className="pb-3 pr-4 font-bold">Kategori</th>
                  <th className="pb-3 pr-4 font-bold">Diterbitkan</th>
                  <th className="pb-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && tickets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                      Memuat daftar e-ticket dari server...
                    </td>
                  </tr>
                ) : filteredTickets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                      {tickets.length === 0
                        ? "Belum ada e-ticket yang diterbitkan."
                        : "Tidak ada e-ticket yang cocok dengan filter Anda."}
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((t) => {
                    const badge = TICKET_STATUS[t.status] || TICKET_STATUS.VALID;
                    return (
                      <tr key={t.id} className="transition-colors hover:bg-slate-50/70">
                        <td className="whitespace-nowrap py-3.5 pr-4">
                          <p className="font-mono font-bold text-brand-600">{t.code}</p>
                          <p className="text-[11px] text-slate-400">Order: {t.orderCode}</p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-slate-900">{t.holderName}</p>
                          <p className="text-[11px] text-slate-400">{t.buyerEmail}</p>
                        </td>
                        <td className="max-w-56 py-3.5 pr-4">
                          <p className="truncate font-semibold text-slate-800" title={t.eventTitle}>
                            {t.eventTitle}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">{t.organizer}</p>
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-4 font-semibold text-slate-700">
                          {t.ticketType}
                        </td>
                        <td className="whitespace-nowrap py-3.5 pr-4 text-slate-500">
                          {t.issuedAt}
                        </td>
                        <td className="whitespace-nowrap py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

export default function AdminTransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-400">
          Memuat data transaksi...
        </div>
      }
    >
      <AdminTransactionsContent />
    </Suspense>
  );
}
