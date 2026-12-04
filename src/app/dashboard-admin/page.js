"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  downloadCsv,
  formatRupiah,
  getAdminCounts,
  useAdminStore,
} from "@/data/admin-dashboard-store";
import { AdminFundDonutChart, AdminTrendChart } from "./admin-charts";

export default function SuperAdminDashboardPage() {
  const { data } = useAdminStore();
  const [period, setPeriod] = useState("30d");
  const [searchTx, setSearchTx] = useState("");

  const counts = getAdminCounts(data);
  const totalGmv = data.events.reduce((acc, ev) => acc + (ev.revenue || 0), 0);
  const totalInfaq = data.events.reduce((acc, ev) => acc + (ev.infaqCollected || 0), 0);
  const totalPlatformFee = Math.round(
    totalGmv * ((data.settings?.platformFeeValue || 3.5) / 100)
  );
  const totalTickets = data.events.reduce((acc, ev) => acc + (ev.sold || 0), 0);
  const publishedEventsCount = data.events.filter((e) => e.status === "PUBLISHED").length;

  const metrics = [
    {
      id: "gmv",
      title: "Total Transaksi (GMV)",
      value: formatRupiah(totalGmv),
      badge: "+14.8%",
      positive: true,
      subtext: "penjualan tiket aktif",
      icon: "creditCard",
      iconBg: "bg-emerald-100 text-emerald-700",
    },
    {
      id: "infaq",
      title: "Infaq Kebaikan Terkumpul",
      value: formatRupiah(totalInfaq),
      badge: "Aktif",
      positive: true,
      subtext: "dari checkout pengunjung",
      icon: "heart",
      iconBg: "bg-gold/15 text-amber-700",
    },
    {
      id: "tickets",
      title: "Total Tiket Terjual",
      value: `${totalTickets.toLocaleString("id-ID")} Tiket`,
      badge: `${publishedEventsCount} Event Aktif`,
      positive: true,
      subtext: `dari ${data.events.length} total event`,
      icon: "ticket",
      iconBg: "bg-brand-100 text-brand-700",
    },
    {
      id: "actionable",
      title: "Antrean Butuh Tindakan",
      value: `${counts.totalActionable} Item`,
      badge: counts.totalActionable > 0 ? "Perlu Tinjauan" : "Semua Beres",
      positive: counts.totalActionable === 0,
      subtext: "EO, event, refund, payout",
      icon: "alert",
      iconBg: counts.totalActionable > 0 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700",
    },
  ];

  const actionQueues = [
    {
      id: "eo",
      label: "Verifikasi EO & Rekening",
      count: counts.pendingEos,
      href: "/dashboard-admin/eo",
      desc: "Tinjau berkas KTP/NPWP, rekening pencairan, & ganti nama EO",
      icon: "building",
      tone: "bg-amber-50 border-amber-200/80 text-amber-800",
      iconTone: "bg-amber-100 text-amber-700",
    },
    {
      id: "events",
      label: "Moderasi Event Baru",
      count: counts.pendingEvents,
      href: "/dashboard-admin/events",
      desc: "Setujui atau tolak event yang menunggu publikasi",
      icon: "ticket",
      tone: "bg-brand-50 border-brand-200/80 text-brand-800",
      iconTone: "bg-brand-100 text-brand-700",
    },
    {
      id: "keuangan",
      label: "Pencairan Dana EO",
      count: counts.pendingPayouts,
      href: "/dashboard-admin/keuangan",
      desc: "Proses permohonan pencairan saldo penjualan ke rekening EO",
      icon: "wallet",
      tone: "bg-emerald-50 border-emerald-200/80 text-emerald-800",
      iconTone: "bg-emerald-100 text-emerald-700",
    },
    {
      id: "refund",
      label: "Pengajuan Refund Pembeli",
      count: counts.pendingRefunds,
      href: "/dashboard-admin/transaksi?tab=refund",
      desc: "Tinjau permintaan pengembalian dana dari pembeli tiket",
      icon: "shield",
      tone: "bg-rose-50 border-rose-200/80 text-rose-800",
      iconTone: "bg-rose-100 text-rose-700",
    },
  ];

  const filteredTransactions = data.transactions.filter((tx) => {
    const q = searchTx.trim().toLowerCase();
    if (!q) return true;
    return (
      tx.id.toLowerCase().includes(q) ||
      tx.buyer.toLowerCase().includes(q) ||
      tx.event.toLowerCase().includes(q)
    );
  });

  const topEvents = [...data.events]
    .filter((e) => e.capacity > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 4);

  const handleExportOverview = () => {
    downloadCsv(
      `ringkasan-transaksi-lmi-${period}.csv`,
      ["ID Transaksi", "Tanggal", "Pembeli", "Email", "Event", "Tiket", "Subtotal", "Biaya Platform", "Infaq", "Total", "Metode", "Status"],
      data.transactions.map((t) => [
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
    <div className="space-y-8">
      {/* 1. WELCOME BANNER & DATE FILTER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 px-2.5 py-1 rounded-full border border-brand-200">
            Pusat Kendali LMI Event
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2 tracking-tight">
            Ringkasan Operasional
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Pantau arus transaksi tiket, penghimpunan infaq kebaikan, verifikasi EO, dan pencairan dana secara terpusat.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <FormSelect
            name="period"
            value={period}
            onValueChange={(nextPeriod) => {
              const periodLabels = {
                today: "Hari Ini",
                "7d": "7 Hari Terakhir",
                "30d": "30 Hari Terakhir",
                year: "Tahun Ini (2026)",
              };
              setPeriod(nextPeriod);
              notify.toast(`Periode tampilan diubah ke: ${periodLabels[nextPeriod] ?? nextPeriod}`);
            }}
            className="w-44"
            options={[
              { value: "today", label: "Hari Ini" },
              { value: "7d", label: "7 Hari Terakhir" },
              { value: "30d", label: "30 Hari Terakhir" },
              { value: "year", label: "Tahun Ini (2026)" },
            ]}
          />

          <Button
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={handleExportOverview}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* 2. STAT METRICS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {metrics.map((metric) => (
          <div
            key={metric.id}
            className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {metric.title}
                </p>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tracking-tight truncate">
                  {metric.value}
                </h3>
              </div>
              <div className={`p-3 rounded-2xl ${metric.iconBg} shrink-0 shadow-sm`}>
                <Icon name={metric.icon} className="w-5 h-5" />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs gap-2">
              <span
                className={`font-bold inline-flex items-center gap-1 shrink-0 ${
                  metric.positive ? "text-emerald-600" : "text-amber-600"
                }`}
              >
                {metric.badge}
              </span>
              <span className="text-slate-400 truncate">{metric.subtext}</span>
            </div>
          </div>
        ))}
      </div>

      {/* 3. QUICK ACTION QUEUES */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {actionQueues.map((q) => (
          <Link
            key={q.id}
            href={q.href}
            className="group bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:border-brand-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${q.iconTone}`}>
                <Icon name={q.icon} className="w-5 h-5" />
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                  q.count > 0 ? q.tone : "bg-slate-50 border-slate-200 text-slate-500"
                }`}
              >
                {q.count > 0 ? `${q.count} Menunggu` : "Kosong"}
              </span>
            </div>

            <div>
              <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-brand-600 transition-colors">
                {q.label}
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">{q.desc}</p>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-bold text-brand-600">
              <span>Buka halaman</span>
              <Icon name="arrowRight" className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        ))}
      </section>

      {/* 4. GRAFIK TREN & DONUT KOMPOSISI ARUS DANA (RECHARTS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
                Tren Transaksi Tiket &amp; Infaq Kebaikan
              </h3>
              <p className="text-xs text-slate-500">
                Perbandingan arus GMV penjualan tiket dan penghimpunan infaq sesuai periode terpilih
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-200/80 px-3 py-1 text-[11px] font-bold text-brand-700 w-fit">
              Tren Periode
            </span>
          </div>
          <AdminTrendChart period={period} />
        </section>

        <section className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm flex flex-col justify-between">
          <div className="mb-2">
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
              Komposisi Arus Dana
            </h3>
            <p className="text-xs text-slate-500">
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

      {/* 5. TWO-COLUMN OPERATIONAL SECTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Tabel Transaksi Terbaru */}
        <div className="lg:col-span-8">
          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
                  Transaksi Tiket Terbaru
                </h3>
                <p className="text-xs text-slate-500">
                  Aktivitas pembelian tiket & infaq kebaikan di seluruh event
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full sm:w-56">
                  <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={searchTx}
                    onChange={(e) => setSearchTx(e.target.value)}
                    placeholder="Cari transaksi / pembeli..."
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

            <div className="overflow-x-auto -mx-6 px-6">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                    <th className="pb-3 font-bold">ID Transaksi</th>
                    <th className="pb-3 font-bold">Pembeli</th>
                    <th className="pb-3 font-bold">Acara Event</th>
                    <th className="pb-3 font-bold">Infaq</th>
                    <th className="pb-3 font-bold">Total</th>
                    <th className="pb-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 font-mono font-bold text-brand-600 whitespace-nowrap">
                        {tx.id}
                      </td>
                      <td className="py-3.5">
                        <p className="font-bold text-slate-900">{tx.buyer}</p>
                        <p className="text-[11px] text-slate-400">{tx.email}</p>
                      </td>
                      <td className="py-3.5 max-w-50 truncate text-slate-700">
                        {tx.event}
                        <span className="block text-[10px] text-slate-400">
                          {tx.ticketsCount} tiket • {tx.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3.5 whitespace-nowrap font-semibold text-amber-700">
                        {tx.infaq > 0 ? formatRupiah(tx.infaq) : "-"}
                      </td>
                      <td className="py-3.5 font-bold text-slate-900 whitespace-nowrap">
                        {formatRupiah(tx.total)}
                      </td>
                      <td className="py-3.5 whitespace-nowrap">
                        {tx.status === "DIBAYAR" && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Lunas
                          </span>
                        )}
                        {tx.status === "MENUNGGU" && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            Menunggu
                          </span>
                        )}
                        {tx.status === "DIBATALKAN" && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            Batal
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Event Terlaris & Audit Activity */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                Event Terlaris Saat Ini
              </h3>
              <Link
                href="/dashboard-admin/events"
                className="text-[11px] font-bold text-brand-600 hover:underline"
              >
                Lihat Semua
              </Link>
            </div>

            <div className="space-y-4">
              {topEvents.map((event) => {
                const pct = Math.min(100, Math.round((event.sold / event.capacity) * 100));
                return (
                  <div key={event.id} className="space-y-1.5 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <h4 className="font-bold text-slate-900 truncate" title={event.title}>
                        {event.title}
                      </h4>
                      <span className="font-extrabold text-slate-900 shrink-0">{pct}%</span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-brand-600 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{event.sold.toLocaleString("id-ID")} / {event.capacity.toLocaleString("id-ID")} tiket</span>
                      <span className="font-semibold text-slate-600">{formatRupiah(event.revenue)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                Log Audit Terbaru
              </h3>
              <Link
                href="/dashboard-admin/pengaturan?tab=audit"
                className="text-[11px] font-bold text-brand-600 hover:underline"
              >
                Semua Log
              </Link>
            </div>

            <div className="space-y-3.5 text-xs text-slate-600">
              {data.auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-brand-500 mt-1.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">{log.target}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{log.detail}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {log.actor} • {log.createdAt}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
