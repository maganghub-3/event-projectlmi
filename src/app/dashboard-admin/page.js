"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import { authFetch } from "@/lib/authClient";
import {
  downloadCsv,
  formatRupiah,
  getAdminCounts,
  useAdminStore,
} from "@/data/admin-dashboard-store";
import { AdminFundDonutChart, AdminTrendChart } from "./admin-charts";

const PERIOD_OPTIONS = [
  { value: "today", label: "Hari Ini" },
  { value: "7d", label: "7 Hari Terakhir" },
  { value: "30d", label: "30 Hari Terakhir" },
  { value: "year", label: "Tahun Ini (2026)" },
];

const PERIOD_LABELS = {
  today: "Hari Ini",
  "7d": "7 Hari Terakhir",
  "30d": "30 Hari Terakhir",
  year: "Tahun Ini (2026)",
};

const TX_STATUS_STYLES = {
  DIBAYAR: {
    label: "Lunas",
    className: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
  },
  MENUNGGU: {
    label: "Menunggu",
    className: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80",
  },
  DIBATALKAN: {
    label: "Batal",
    className: "bg-slate-100 text-slate-600 ring-1 ring-slate-200/80",
  },
};

export default function SuperAdminDashboardPage() {
  const { data } = useAdminStore();
  const [period, setPeriod] = useState("30d");
  const [searchTx, setSearchTx] = useState("");
  const [pendingEoApiCount, setPendingEoApiCount] = useState(0);

  useEffect(() => {
    let active = true;
    authFetch("/api/verifikasi-penyelenggara?status=MENUNGGU&limit=1", {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        setPendingEoApiCount(Number(json.meta?.total ?? 0));
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  const counts = getAdminCounts(data);
  const events = data.events || [];
  const transactions = data.transactions || [];
  const auditLogs = data.auditLogs || [];

  const platformFeeRate = data.settings?.platformFeeValue ?? 3.5;
  const totalGmv = events.reduce((acc, ev) => acc + (ev.revenue || 0), 0);
  const totalInfaq = events.reduce((acc, ev) => acc + (ev.infaqCollected || 0), 0);
  const totalPlatformFee = Math.round(totalGmv * (platformFeeRate / 100));
  const totalTickets = events.reduce((acc, ev) => acc + (ev.sold || 0), 0);
  const publishedEventsCount = events.filter((e) => e.status === "PUBLISHED").length;

  const actionQueues = [
    {
      id: "eo",
      label: "Verifikasi EO",
      count: pendingEoApiCount,
      href: "/dashboard-admin/eo/pendaftaran",
      icon: "building",
      dotClass: "bg-amber-500",
      badgeClass: "bg-amber-100 text-amber-800",
      borderClass: "border-amber-200/90 hover:border-amber-400",
    },
    {
      id: "events",
      label: "Moderasi Event",
      count: counts.pendingEvents,
      href: "/dashboard-admin/events",
      icon: "ticket",
      dotClass: "bg-brand-500",
      badgeClass: "bg-brand-100 text-brand-800",
      borderClass: "border-brand-200/90 hover:border-brand-400",
    },
    {
      id: "keuangan",
      label: "Pencairan EO",
      count: counts.pendingPayouts,
      href: "/dashboard-admin/keuangan",
      icon: "wallet",
      dotClass: "bg-emerald-500",
      badgeClass: "bg-emerald-100 text-emerald-800",
      borderClass: "border-emerald-200/90 hover:border-emerald-400",
    },
    {
      id: "refund",
      label: "Ajuan Refund",
      count: counts.pendingRefunds,
      href: "/dashboard-admin/transaksi?tab=refund",
      icon: "shield",
      dotClass: "bg-rose-500",
      badgeClass: "bg-rose-100 text-rose-800",
      borderClass: "border-rose-200/90 hover:border-rose-400",
    },
  ];

  const metrics = [
    {
      id: "gmv",
      title: "Total Transaksi (GMV)",
      value: formatRupiah(totalGmv),
      badge: "+14.8%",
      badgeTone: "bg-emerald-50 text-emerald-700",
      subtext: "akumulasi penjualan tiket",
      icon: "creditCard",
    },
    {
      id: "infaq",
      title: "Infaq Kebaikan",
      value: formatRupiah(totalInfaq),
      badge: "Terkumpul",
      badgeTone: "bg-amber-50 text-amber-700",
      subtext: "dari checkout pembeli",
      icon: "heart",
    },
    {
      id: "fee",
      title: "Pendapatan Platform",
      value: formatRupiah(totalPlatformFee),
      badge: `${platformFeeRate}% Fee`,
      badgeTone: "bg-brand-50 text-brand-700",
      subtext: "estimasi biaya layanan",
      icon: "wallet",
    },
    {
      id: "tickets",
      title: "Total Tiket Terjual",
      value: `${totalTickets.toLocaleString("id-ID")} Tiket`,
      badge: `${publishedEventsCount} Aktif`,
      badgeTone: "bg-slate-100 text-slate-700",
      subtext: `dari ${events.length} total event`,
      icon: "ticket",
    },
  ];

  const filteredTransactions = transactions.filter((tx) => {
    const q = searchTx.trim().toLowerCase();
    if (!q) return true;
    return (
      (tx.id || "").toLowerCase().includes(q) ||
      (tx.buyer || "").toLowerCase().includes(q) ||
      (tx.event || "").toLowerCase().includes(q)
    );
  });

  const visibleTransactions = filteredTransactions.slice(0, 7);

  const topEvents = [...events]
    .filter((e) => e.capacity > 0)
    .sort((a, b) => (b.revenue || 0) - (a.revenue || 0))
    .slice(0, 4);

  const handlePeriodChange = (nextPeriod) => {
    setPeriod(nextPeriod);
    notify.toast(
      `Periode tampilan diubah ke: ${PERIOD_LABELS[nextPeriod] ?? nextPeriod}`
    );
  };

  const handleExportOverview = () => {
    downloadCsv(
      `ringkasan-transaksi-lmi-${period}.csv`,
      [
        "ID Transaksi",
        "Tanggal",
        "Pembeli",
        "Email",
        "Event",
        "Tiket",
        "Subtotal",
        "Biaya Platform",
        "Infaq",
        "Total",
        "Metode",
        "Status",
      ],
      transactions.map((t) => [
        t.id,
        t.date,
        t.buyer,
        t.email,
        t.event,
        t.ticketsCount,
        t.subtotal,
        t.platformFee,
        t.infaq,
        t.total,
        t.paymentMethod,
        t.status,
      ])
    );
    notify.success("Laporan CSV ringkasan transaksi berhasil diunduh.");
  };

  return (
    <div className="space-y-6">
      {/* 1. HEADER LANGSUNG DI CANVAS */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
            Pusat Kendali LMI Event
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            Ringkasan Operasional
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pantau arus transaksi tiket, penghimpunan infaq, verifikasi EO, dan pencairan dana.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <FormSelect
            name="period"
            value={period}
            onValueChange={handlePeriodChange}
            className="w-full sm:w-44 bg-white"
            options={PERIOD_OPTIONS}
          />
          <Button
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={handleExportOverview}
            className="h-10 w-full justify-center whitespace-nowrap sm:w-auto"
          >
            Export CSV
          </Button>
        </div>
      </header>

      {/* 2. COMPACT ACTION STRIP (ANTREAN BUTUH TINDAKAN) */}
      <section aria-label="Antrean butuh tindakan" className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-slate-500">
            Antrean Tindakan
            {counts.totalActionable > 0 && (
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 tabular-nums">
                {counts.totalActionable} perlu ditinjau
              </span>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {actionQueues.map((q) => {
            const hasPending = q.count > 0;
            return (
              <Link
                key={q.id}
                href={q.href}
                className={`group flex items-center justify-between gap-3 px-4 py-3 rounded-xl border transition-all ${
                  hasPending
                    ? `bg-white ${q.borderClass} shadow-2xs`
                    : "bg-slate-50/70 border-slate-200/70 hover:bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      hasPending ? `${q.dotClass} animate-pulse` : "bg-slate-300"
                    }`}
                  />
                  <Icon
                    name={q.icon}
                    className={`w-4 h-4 shrink-0 ${
                      hasPending ? "text-slate-700" : "text-slate-400"
                    }`}
                  />
                  <span className="text-xs font-bold text-slate-700 group-hover:text-brand-700 truncate">
                    {q.label}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${
                      hasPending
                        ? q.badgeClass
                        : "bg-slate-200/70 text-slate-500"
                    }`}
                  >
                    {q.count}
                  </span>
                  <Icon
                    name="arrowRight"
                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-600 transition-transform group-hover:translate-x-0.5"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. KPI CARDS (FINANSIAL & PERFORMA) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metrics.map((metric) => (
          <div
            key={metric.id}
            className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-colors flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-500">
                {metric.title}
              </p>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 shrink-0">
                <Icon name={metric.icon} className="w-4 h-4" />
              </div>
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-3 tracking-tight tabular-nums">
              {metric.value}
            </h2>

            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md font-bold text-[11px] shrink-0 ${metric.badgeTone}`}
              >
                {metric.badge}
              </span>
              <span className="text-slate-400 truncate">{metric.subtext}</span>
            </div>
          </div>
        ))}
      </section>

      {/* 4. GRAFIK TREN & DONUT KOMPOSISI ARUS DANA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                Tren Transaksi Tiket &amp; Infaq Kebaikan
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan GMV penjualan tiket dan penghimpunan infaq ({PERIOD_LABELS[period] ?? period})
              </p>
            </div>
            <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 w-fit">
              {PERIOD_LABELS[period] ?? period}
            </span>
          </div>
          <AdminTrendChart period={period} />
        </section>

        <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div className="mb-2">
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
              Komposisi Arus Dana
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Proporsi Hak EO, Infaq Kebaikan, dan Biaya Platform
            </p>
          </div>
          <AdminFundDonutChart
            gmv={totalGmv}
            infaq={totalInfaq}
            platformFee={totalPlatformFee}
          />
        </section>
      </div>

      {/* 5. TABEL TRANSAKSI TERBARU + EVENT TERLARIS (SEIMBANG) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT COLUMN: Tabel Transaksi */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                Transaksi Tiket Terbaru
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan {visibleTransactions.length} dari {filteredTransactions.length} transaksi
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full sm:w-56">
                <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchTx}
                  onChange={(e) => setSearchTx(e.target.value)}
                  placeholder="Cari ID, pembeli, event..."
                  className="bg-transparent text-xs outline-none w-full text-slate-800 placeholder-slate-400 font-medium"
                />
              </div>
              <Link
                href="/dashboard-admin/transaksi"
                className="shrink-0 text-xs font-bold text-brand-600 hover:underline px-2"
              >
                Semua
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6 flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="pb-3 pr-3 font-bold">ID Transaksi</th>
                  <th className="pb-3 pr-3 font-bold">Pembeli</th>
                  <th className="pb-3 pr-3 font-bold">Event</th>
                  <th className="pb-3 px-3 font-bold text-right">Infaq</th>
                  <th className="pb-3 px-3 font-bold text-right">Total</th>
                  <th className="pb-3 pl-3 font-bold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {visibleTransactions.length > 0 ? (
                  visibleTransactions.map((tx) => {
                    const statusStyle = TX_STATUS_STYLES[tx.status] || {
                      label: tx.status || "-",
                      className: "bg-slate-100 text-slate-600",
                    };

                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 pr-3 font-mono font-bold text-brand-600 whitespace-nowrap">
                          {tx.id}
                        </td>
                        <td className="py-3.5 pr-3">
                          <p className="font-bold text-slate-900">{tx.buyer}</p>
                          <p className="text-[11px] text-slate-400">{tx.email}</p>
                        </td>
                        <td className="py-3.5 pr-3 max-w-52">
                          <p className="truncate font-semibold text-slate-700" title={tx.event}>
                            {tx.event}
                          </p>
                          <span className="block text-[10px] text-slate-400">
                            {tx.ticketsCount} tiket • {tx.paymentMethod}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-semibold text-amber-700 tabular-nums">
                          {tx.infaq > 0 ? formatRupiah(tx.infaq) : "-"}
                        </td>
                        <td className="py-3.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                          {formatRupiah(tx.total)}
                        </td>
                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${statusStyle.className}`}
                          >
                            {statusStyle.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-slate-400 text-xs"
                    >
                      Tidak ada transaksi yang cocok dengan pencarian{" "}
                      <span className="font-bold text-slate-600">
                        &ldquo;{searchTx}&rdquo;
                      </span>
                      .
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* RIGHT COLUMN: Event Terlaris */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                Event Terlaris
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Berdasarkan pendapatan tertinggi
              </p>
            </div>
            <Link
              href="/dashboard-admin/events"
              className="text-[11px] font-bold text-brand-600 hover:underline shrink-0"
            >
              Lihat Semua
            </Link>
          </div>

          {topEvents.length > 0 ? (
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              {topEvents.map((event) => {
                const pct = Math.min(
                  100,
                  Math.round((event.sold / event.capacity) * 100)
                );
                return (
                  <div
                    key={event.id}
                    className="space-y-1.5 pb-4 border-b border-slate-100 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between text-xs gap-2">
                      <h4
                        className="font-bold text-slate-900 truncate"
                        title={event.title}
                      >
                        {event.title}
                      </h4>
                      <span className="font-extrabold text-slate-900 shrink-0 tabular-nums">
                        {pct}%
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-brand-600 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                      <span>
                        {event.sold.toLocaleString("id-ID")} /{" "}
                        {event.capacity.toLocaleString("id-ID")} tiket
                      </span>
                      <span className="font-semibold text-slate-600">
                        {formatRupiah(event.revenue)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-8 text-center my-auto">
              Belum ada data event aktif.
            </p>
          )}
        </section>
      </div>

      {/* 6. LOG AKTIVITAS / AUDIT TERBARU (LANDSCAPE FULL-WIDTH) */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
              Log Aktivitas &amp; Audit Terbaru
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Riwayat tindakan admin, moderasi, dan perubahan konfigurasi sistem
            </p>
          </div>
          <Link
            href="/dashboard-admin/pengaturan?tab=audit"
            className="text-xs font-bold text-brand-600 hover:underline w-fit"
          >
            Lihat Semua Log
          </Link>
        </div>

        {auditLogs.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {auditLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-6 hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-brand-500 mt-1.5 sm:mt-0 shrink-0" />
                  <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                    <span className="text-xs font-bold text-slate-900 shrink-0">
                      {log.target}
                    </span>
                    <span className="hidden sm:inline text-slate-300">•</span>
                    <p className="text-xs text-slate-500 truncate">
                      {log.detail}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pl-5 sm:pl-0 shrink-0">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-semibold text-slate-700">
                    {log.actor}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                    {log.createdAt}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-6 text-center">
            Belum ada aktivitas audit tercatat.
          </p>
        )}
      </section>
    </div>
  );
}