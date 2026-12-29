"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Circle,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Mail,
  Package,
  QrCode,
  RefreshCw,
  Shirt,
  ShoppingBag,
  Tag,
  Truck,
  Users,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import QrCameraScannerModal from "@/components/events/qr-camera-scanner";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
} from "@/components/ui/chart";
import {
  summarizeAddonSales,
  summarizeMerchandiseVariants,
  ticketStatus,
} from "@/lib/event-tickets";
import { readOrders } from "@/lib/booking-store";
import {
  FORMATS,
  REFUND_POLICIES,
  TIMEZONES,
  formatDateTimeId,
} from "@/lib/schemas/event-wizard";
import notify from "@/lib/sweetalert";
import { downloadCsv, formatFilenameDate } from "@/lib/export-csv";
import { exportEoEventReportPdf } from "@/lib/export-pdf";
import {
  formatRupiah,
  getEventStats,
  getStatusLabel,
  getStatusVariant,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";

const SALES_CHART_MARGIN = { top: 12, right: 8, left: 0, bottom: 0 };
const SALES_AXIS_TICK = { fill: "#94a3b8", fontSize: 11 };
const SALES_LEGEND_STYLE = { fontSize: 11, color: "#64748b" };
const SALES_DOT_TICKETS = { r: 4, fill: "#4f46e5", stroke: "#ffffff", strokeWidth: 2 };
const SALES_DOT_REVENUE = { r: 3.5, fill: "#db510cff", stroke: "#ffffff", strokeWidth: 2 };
const SALES_ACTIVE_DOT_TICKETS = { r: 6, fill: "#4f46e5" };
const SALES_ACTIVE_DOT_REVENUE = { r: 5, fill: "#b93506ff" };
const formatRevenueAxis = (value) => {
  const num = Number(value || 0);
  if (num >= 1_000_000) {
    const jt = num / 1_000_000;
    return `${Number.isInteger(jt) ? jt : jt.toFixed(1).replace(".", ",")} jt`;
  }
  if (num >= 1_000) return `${Math.round(num / 1_000)} rb`;
  return `Rp ${num}`;
};
const formatSalesTooltip = (value, entry) =>
  entry.dataKey === "revenue" ? formatRupiah(value) : `${value} tiket`;

export function SalesChart({ data }) {
  if (!data?.length) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-400">
        Belum ada penjualan harian untuk acara ini.
      </div>
    );
  }

  // Jika penjualan baru tercatat di 1 tanggal, tambahkan titik awal 0 agar kurva & area tetap tergambar jelas.
  const chartData =
    data.length === 1
      ? [{ date: "Sebelumnya", sold: 0, revenue: 0 }, data[0]]
      : data;

  return (
    <ChartContainer height={300}>
      <AreaChart data={chartData} margin={SALES_CHART_MARGIN}>
        <defs>
          <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          tick={SALES_AXIS_TICK}
          dy={8}
        />
        <YAxis
          yAxisId="tickets"
          tickLine={false}
          axisLine={false}
          tick={SALES_AXIS_TICK}
          width={44}
          allowDecimals={false}
        />
        <YAxis
          yAxisId="revenue"
          orientation="right"
          tickLine={false}
          axisLine={false}
          tick={SALES_AXIS_TICK}
          tickFormatter={formatRevenueAxis}
          width={52}
        />

        <ChartTooltip formatter={formatSalesTooltip} />
        <ChartLegend
          verticalAlign="top"
          height={30}
          iconType="circle"
          wrapperStyle={SALES_LEGEND_STYLE}
        />

        <Area
          yAxisId="tickets"
          type="monotone"
          dataKey="sold"
          name="Tiket terjual"
          stroke="#4f46e5"
          strokeWidth={3}
          fill="url(#salesGradient)"
          dot={SALES_DOT_TICKETS}
          activeDot={SALES_ACTIVE_DOT_TICKETS}
        />
        <Area
          yAxisId="revenue"
          type="monotone"
          dataKey="revenue"
          name="Pendapatan"
          stroke="#db510cff"
          strokeWidth={2}
          strokeDasharray="5 4"
          fill="none"
          dot={SALES_DOT_REVENUE}
          activeDot={SALES_ACTIVE_DOT_REVENUE}
        />
      </AreaChart>
    </ChartContainer>
  );
}

function SectionCard({ title, subtitle, children }) {
  return (
    <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
      <div className="mb-5">
        <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

const TICKET_STATUS_VARIANT = {
  valid: "warning",
  ditukar: "secondary",
  "sudah masuk": "success",
};

export function RingkasanPanel({ event, attendees, onToggleCheckIn }) {
  const stats = getEventStats(event);
  const checkedIn = attendees.filter((row) => row.checkedIn).length;
  const recent = attendees.slice(0, 4);

  const metrics = [
    {
      title: "Penjualan",
      value: formatRupiah(stats.revenue),
      subtext: `${event.sold.toLocaleString("id-ID")} tiket terjual`,
      icon: "creditCard",
      iconBg: "bg-emerald-100 text-emerald-700",
    },
    {
      title: "Kuota Tersisa",
      value: `${stats.remaining.toLocaleString("id-ID")} tiket`,
      subtext: `dari ${event.quota.toLocaleString("id-ID")} kuota`,
      icon: "ticket",
      iconBg: "bg-brand-100 text-brand-700",
    },
    {
      title: "Check-in",
      value: `${checkedIn} pesanan`,
      subtext: `dari ${attendees.length} pesanan masuk`,
      icon: "users",
      iconBg: "bg-purple-100 text-purple-700",
    },
    {
      title: "Saldo Event",
      value: formatRupiah(event.balance),
      subtext: "siap dicairkan",
      icon: "wallet",
      iconBg: "bg-amber-100 text-amber-700",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.title}
            className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
          >
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${m.iconBg}`}>
              <Icon name={m.icon} className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">{m.title}</p>
              <p className="mt-1 text-xl font-black text-slate-900">{m.value}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">{m.subtext}</p>
            </div>
          </div>
        ))}
      </div>

      <SectionCard
        title="Grafik Penjualan Harian"
        subtitle={`Penjualan tiket ${event.title} beberapa hari terakhir.`}
      >
        <SalesChart
          data={
            Array.isArray(event.dailySales)
              ? event.dailySales
              : Array.isArray(event.salesDaily)
                ? event.salesDaily
                : []
          }
        />
      </SectionCard>

      <SectionCard
        title="Pesanan Terbaru"
        subtitle="Beberapa pesanan terakhir untuk acara ini."
      >
        <div className="divide-y divide-slate-100">
          {recent.map((row) => (
            <div key={row.id} className="flex items-center justify-between py-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">{row.name}</p>
                <p className="text-[11px] text-slate-400">
                  {row.id} • {row.ticketType}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-slate-800">{formatRupiah(row.total)}</span>
                <Button
                  size="sm"
                  variant="outline"
                  rounded="lg"
                  onClick={() => onToggleCheckIn(row.id)}
                >
                  {row.checkedIn ? "Batalkan" : "Tandai Hadir"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

function EmptyValue({ href, actionLabel = "Isi sekarang" }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs text-slate-400">
      <span>Belum diisi</span>
      {href && (
        <Link
          href={href}
          className="font-bold text-brand-700 underline-offset-2 hover:underline"
        >
          {actionLabel}
        </Link>
      )}
    </span>
  );
}

function formatShortDateId(iso, timeZone = "Asia/Jakarta") {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatEventTimeRange(startAt, endAt, timezone = "Asia/Jakarta", fallback = "") {
  if (!startAt) return fallback && fallback !== "-" ? fallback : "";
  const start = new Date(startAt);
  if (Number.isNaN(start.getTime())) return fallback && fallback !== "-" ? fallback : "";

  const zoneShort = TIMEZONES.find((z) => z.id === timezone)?.short || "WIB";
  const dateFmt = new Intl.DateTimeFormat("id-ID", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timeFmt = new Intl.DateTimeFormat("id-ID", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const startDate = dateFmt.format(start);
  const startTime = timeFmt.format(start);
  if (!endAt) return `${startDate}, ${startTime} ${zoneShort}`;

  const end = new Date(endAt);
  if (Number.isNaN(end.getTime())) return `${startDate}, ${startTime} ${zoneShort}`;

  const endDate = dateFmt.format(end);
  const endTime = timeFmt.format(end);
  if (startDate === endDate) {
    return `${startDate}, ${startTime} – ${endTime} ${zoneShort}`;
  }
  return `${startDate}, ${startTime} – ${endDate}, ${endTime} ${zoneShort}`;
}

function ticketBadgeMeta(ticket) {
  const status = ticketStatus(ticket);
  if (status === "on_sale") return { label: "Dijual", variant: "success" };
  if (status === "paused") return { label: "Dijeda", variant: "warning" };
  if (status === "sold_out") return { label: "Habis", variant: "secondary" };
  if (status === "upcoming") return { label: "Belum mulai", variant: "outline" };
  return { label: "Berakhir", variant: "secondary" };
}

export function InfoPanel({
  event,
  isWizard = false,
  bankVerified = false,
  user,
  readOnly = false,
}) {
  const editStepHref = (step) => {
    if (readOnly) return null;
    return isWizard || event.isServerEvent
      ? `/dashboard-eo/event/${event.id}/edit?step=${step}`
      : `/dashboard-eo/event/${event.id}/pengaturan`;
  };

  const formatLabel =
    FORMATS.find((f) => f.id === event.format)?.label || event.format || "Offline";
  const refundLabel =
    REFUND_POLICIES.find((r) => r.id === event.refundPolicy)?.label ||
    event.refundPolicy ||
    "";
  const timeRange = formatEventTimeRange(
    event.startAt,
    event.endAt,
    event.timezone,
    event.date
  );
  const paragraphs = String(event.description || "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const termsList = Array.isArray(event.terms)
    ? event.terms.map((t) => String(t || "").trim()).filter(Boolean)
    : String(event.terms || "")
        .split(/\n+/)
        .map((t) => t.trim())
        .filter(Boolean);

  const hasValidDates = Boolean(
    (event.startAt &&
      event.endAt &&
      new Date(event.endAt) > new Date(event.startAt)) ||
      (!isWizard && event.date && event.date !== "-")
  );

  const readinessItems = [
    { label: "Poster", done: event.hasPoster ?? Boolean(event.poster), href: editStepHref(1) },
    { label: "Deskripsi", done: paragraphs.length > 0, href: editStepHref(1) },
    { label: "S&K", done: termsList.length > 0, href: editStepHref(4) },
    { label: "Minimal satu tiket", done: (event.ticketTypes || []).length > 0, href: editStepHref(3) },
    { label: "Tanggal valid", done: hasValidDates, href: editStepHref(2) },
    { label: "Kebijakan refund", done: Boolean(refundLabel), href: editStepHref(4) },
    { label: "Rekening terverifikasi", done: bankVerified, href: "/dashboard-eo/profil" },
  ];
  const readyCount = readinessItems.filter((i) => i.done).length;

  const isOnline = event.format === "ONLINE";
  const isHybrid = event.format === "HYBRID";
  const showPhysicalLocation = !isOnline;
  const showOnlineLink = isOnline || isHybrid;
  const hasPhysicalLocation = Boolean(event.venue || event.address || event.city);
  const tickets = event.ticketTypes || [];
  const faqs = event.faq || [];
  const hasContact = Boolean(
    event.contactRole ||
      event.contactPersonName ||
      event.contactName ||
      event.contactEmail ||
      event.contactWhatsapp ||
      event.enableWhatsappContact ||
      event.enableEmailContact
  );
  const publishedDate = formatShortDateId(event.publishedAt || event.createdAt);

  const publishedSummary =
    event.status === "aktif"
      ? "Penjualan dibuka"
      : event.status === "jeda" || event.status === "ditutup"
        ? "Penjualan dijeda"
        : event.status === "selesai"
          ? "Acara selesai"
          : "";

  return (
    <div className="space-y-6">
      {/* 2. Bilah kesiapan (draft) / baris ringkas (terbit) */}
      {!readOnly && event.status === "draft" ? (
        <section className="rounded-3xl border border-amber-200/80 bg-amber-50/50 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Bilah Kesiapan Publikasi
              </h3>
              <p className="text-xs text-slate-500">
                Lengkapi daftar periksa berikut sebelum menerbitkan acara.
              </p>
            </div>
            <Badge variant={readyCount === readinessItems.length ? "success" : "warning"}>
              {readyCount}/{readinessItems.length} terpenuhi
            </Badge>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {readinessItems.map((item) =>
              item.done ? (
                <div
                  key={item.label}
                  className="flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-white px-3 py-2 text-xs font-semibold text-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item.label}</span>
                </div>
              ) : (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700"
                >
                  <span className="flex items-center gap-2">
                    <Circle className="h-4 w-4 shrink-0 text-amber-500" />
                    {item.label}
                  </span>
                  <span className="text-[11px] font-bold text-brand-700">Isi</span>
                </Link>
              )
            )}
          </div>
        </section>
      ) : publishedSummary ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Terbit{publishedDate ? ` sejak ${publishedDate}` : ""} · {publishedSummary}
          </span>
        </div>
      ) : null}

      {/* 3. Informasi utama */}
      <SectionCard title="Informasi Utama" subtitle="Ringkasan identitas, jadwal, lokasi, dan kapasitas acara.">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[260px_1fr]">
          <div>
            {event.hasPoster ?? Boolean(event.poster) ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={event.poster}
                alt={`Poster ${event.title}`}
                className="h-56 w-full rounded-2xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-56 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center">
                <span className="text-xs font-semibold text-slate-400">Poster belum diisi</span>
                {!readOnly && editStepHref(1) && (
                  <Link
                    href={editStepHref(1)}
                    className="text-xs font-bold text-brand-700 hover:underline"
                  >
                    Isi sekarang
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                  {event.category}
                  {event.subCategory ? ` · ${event.subCategory}` : ""}
                </span>
                <Badge variant="outline" className="text-[11px]">
                  {formatLabel}
                </Badge>
              </div>
              <h3 className="mt-1 text-xl font-black text-slate-900">
                {event.title || <EmptyValue href={editStepHref(1)} />}
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 text-slate-600 sm:col-span-2">
                <Icon name="calendar" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Waktu Pelaksanaan
                  </p>
                  <p className="text-xs font-semibold text-slate-800">
                    {timeRange || <EmptyValue href={editStepHref(2)} />}
                  </p>
                </div>
              </div>

              {showPhysicalLocation && (
                <div className="flex items-start gap-2.5 text-slate-600 sm:col-span-2">
                  <Icon name="mapPin" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Lokasi
                    </p>
                    {hasPhysicalLocation ? (
                      <div className="text-xs text-slate-700">
                        <p className="font-semibold text-slate-900">
                          {[event.venue, event.city].filter(Boolean).join(", ")}
                        </p>
                        {event.address && <p className="text-slate-500">{event.address}</p>}
                        {event.mapUrl && (
                          <a
                            href={event.mapUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 font-bold text-brand-700 hover:underline"
                          >
                            Buka di peta
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <EmptyValue href={editStepHref(2)} />
                    )}
                  </div>
                </div>
              )}

              {showOnlineLink && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-brand-200/80 bg-brand-50/40 p-3 text-slate-600 sm:col-span-2">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                      Tautan Acara Online (Hanya untuk Panitia)
                    </p>
                    {event.onlineUrl ? (
                      <a
                        href={event.onlineUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-xs font-semibold text-brand-700 hover:underline"
                      >
                        <span className="truncate">{event.onlineUrl}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <EmptyValue href={editStepHref(2)} />
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2.5 text-slate-600">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Kapasitas Total
                  </p>
                  <p className="text-xs font-semibold text-slate-800">
                    {Number(event.capacity || event.quota) > 0 ? (
                      `${Number(event.capacity || event.quota).toLocaleString("id-ID")} orang`
                    ) : (
                      <EmptyValue href={editStepHref(2)} />
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-slate-600">
                <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Batas Usia
                  </p>
                  <p className="text-xs font-semibold text-slate-800">
                    {event.ageLimit || <EmptyValue href={editStepHref(1)} />}
                  </p>
                </div>
              </div>

              {(event.tags || []).length > 0 && (
                <div className="flex items-start gap-2.5 text-slate-600 sm:col-span-2">
                  <Tag className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Tag
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {event.tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-[11px]">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 4. Deskripsi (paragraf) */}
      <SectionCard title="Deskripsi" subtitle="Penjelasan lengkap acara yang dilihat calon peserta.">
        {paragraphs.length > 0 ? (
          <div className="space-y-3 text-xs leading-relaxed text-slate-600">
            {paragraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        ) : (
          <EmptyValue href={editStepHref(1)} />
        )}
      </SectionCard>

      {/* 5. Ringkasan tiket */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Ringkasan Tiket</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Harga, keterisian kuota, periode jual, dan status tiap kategori tiket.
            </p>
          </div>
          <Link
            href={`/dashboard-eo/event/${event.id}/tiket`}
            className="text-xs font-bold text-brand-700 hover:underline"
          >
            Kelola tiket →
          </Link>
        </div>

        <div className="mt-4">
          {tickets.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="pb-2.5 pr-4 font-bold">Nama Tiket</th>
                    <th className="pb-2.5 pr-4 font-bold">Harga</th>
                    <th className="pb-2.5 pr-4 font-bold">Terjual / Kuota</th>
                    <th className="pb-2.5 pr-4 font-bold">Periode Jual</th>
                    <th className="pb-2.5 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.map((ticket) => {
                    const badge = ticketBadgeMeta(ticket);
                    const startText = ticket.saleStart
                      ? formatDateTimeId(ticket.saleStart, event.timezone)
                      : "";
                    const endText = ticket.saleEnd
                      ? formatDateTimeId(ticket.saleEnd, event.timezone)
                      : "";
                    const period =
                      startText || endText
                        ? `${startText || "-"} – ${endText || "-"}`
                        : "Mengikuti jadwal acara";
                    return (
                      <tr key={ticket.id || ticket.name}>
                        <td className="py-3 pr-4 font-semibold text-slate-900">{ticket.name}</td>
                        <td className="py-3 pr-4 text-slate-700">
                          {Number(ticket.price) === 0 ? "Gratis" : formatRupiah(ticket.price)}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {ticket.sold} / {ticket.quota}
                        </td>
                        <td className="py-3 pr-4 text-slate-500">{period}</td>
                        <td className="py-3">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyValue href={editStepHref(3)} />
          )}
        </div>
      </section>

      {/* 6. Syarat dan kebijakan */}
      <SectionCard
        title="Syarat dan Kebijakan"
        subtitle="Syarat & Ketentuan peserta, kebijakan refund, kontak panitia, dan FAQ."
      >
        <div className="space-y-5 text-xs">
          <div>
            <p className="font-bold text-slate-800">Syarat &amp; Ketentuan</p>
            {termsList.length > 0 ? (
              <ol className="mt-2 space-y-1.5 leading-relaxed text-slate-600">
                {termsList.map((term, idx) => (
                  <li key={`${idx}-${term}`} className="flex gap-2">
                    <span className="font-bold text-brand-700">{idx + 1}.</span>
                    <span>{term}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="mt-1">
                <EmptyValue href={editStepHref(4)} />
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="font-bold text-slate-800">Kebijakan Refund</p>
            <div className="mt-1 text-slate-600">
              {refundLabel || <EmptyValue href={editStepHref(4)} />}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="font-bold text-slate-800">Kontak Publik Acara</p>
            {hasContact ? (
              <div className="mt-1.5 space-y-1.5 text-slate-600">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-800">
                    {event.contactRole || "Panitia"}
                  </span>
                  {(event.contactPersonName || event.contactName) && (
                    <span className="text-slate-500">
                      ({event.contactPersonName || event.contactName})
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">
                    Formulir platform: Aktif
                  </span>
                  {event.enableWhatsappContact && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                      WhatsApp: {event.contactWhatsapp || "Mengikuti Profil Organisasi"}
                    </span>
                  )}
                  {event.enableEmailContact && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                      <Mail className="h-3 w-3 text-slate-500" />
                      {event.contactEmail || "Mengikuti Profil Organisasi"}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <EmptyValue href={editStepHref(4)} />
              </div>
            )}
          </div>

          {faqs.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <p className="font-bold text-slate-800">FAQ</p>
              <dl className="mt-2 space-y-2.5">
                {faqs.map((item, idx) => (
                  <div key={`${idx}-${item.question}`} className="rounded-xl bg-slate-50 p-3">
                    <dt className="font-bold text-slate-800">{item.question}</dt>
                    <dd className="mt-1 text-slate-600">{item.answer}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </SectionCard>

      {/* 7. Metadata */}
      <SectionCard title="Metadata &amp; Riwayat Perubahan" subtitle="Identitas tautan publik dan catatan pembaruan.">
        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Alamat Halaman Publik
            </p>
            <p className="mt-1 font-mono text-slate-700">
              {event.slug ? `/event/${event.slug}` : <EmptyValue href={editStepHref(1)} />}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Dibuat Pada
            </p>
            <p className="mt-1 text-slate-700">
              {event.createdAt
                ? formatDateTimeId(event.createdAt, event.timezone)
                : "-"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Terakhir Diubah
            </p>
            <p className="mt-1 text-slate-700">
              {event.updatedAt
                ? `${formatDateTimeId(event.updatedAt, event.timezone)} · ${event.updatedBy || user?.name || "Penyelenggara"}`
                : "-"}
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-xs font-bold text-slate-800">Riwayat Perubahan Penting</p>
          {(event.changeHistory || []).length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
              {event.changeHistory.map((entry, idx) => (
                <li key={`${entry.at}-${idx}`} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{entry.label}</span>
                  <span className="text-[11px] text-slate-400">
                    {formatDateTimeId(entry.at, event.timezone)} · {entry.by || "Penyelenggara"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-slate-400">
              Belum ada perubahan jadwal atau lokasi yang tercatat.
            </p>
          )}
        </div>
      </SectionCard>
    </div>
  );
}

export function TiketPanel({ event }) {
  return (
    <SectionCard
      title="Jenis Tiket"
      subtitle="Harga, kuota, periode penjualan, dan tiket terjual per hari."
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <th className="py-3 pr-4">Jenis Tiket</th>
              <th className="py-3 pr-4">Harga</th>
              <th className="py-3 pr-4">Kuota</th>
              <th className="py-3 pr-4">Periode Jual</th>
              <th className="py-3">Tiket Harian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(event.ticketTypes || []).map((ticket) => {
              const pct = Math.min(100, Math.round((ticket.sold / Math.max(ticket.quota, 1)) * 100));
              return (
                <tr key={ticket.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pr-4 font-bold text-slate-900">{ticket.name}</td>
                  <td className="py-3.5 pr-4 font-semibold text-slate-700">
                    {formatRupiah(ticket.price)}
                  </td>
                  <td className="py-3.5 pr-4 text-slate-600">
                    {ticket.sold} / {ticket.quota}
                  </td>
                  <td className="py-3.5 pr-4 text-slate-600">
                    <span className="block">
                      {ticket.saleStart
                        ? formatDateTimeId(ticket.saleStart, event.timezone)
                        : "-"}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      s/d{" "}
                      {ticket.saleEnd
                        ? formatDateTimeId(ticket.saleEnd, event.timezone)
                        : "-"}
                    </span>
                  </td>
                  <td className="py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-brand-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-brand-700">{pct}%</span>
                    </div>
                  </td>
                </tr>
              );
            })}
            {(event.ticketTypes || []).length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                  Belum ada kategori tiket untuk acara ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

const ORDER_STATUS_BADGE = {
  DIBAYAR: { label: "Dibayar", variant: "success" },
  MENUNGGU: { label: "Menunggu", variant: "warning" },
  DIBATALKAN: { label: "Dibatalkan", variant: "secondary" },
  KEDALUWARSA: { label: "Kedaluwarsa", variant: "secondary" },
};

export function PesananPanel({ event, attendees, orders }) {
  const [query, setQuery] = useState("");
  const sourceRows = useMemo(
    () => (Array.isArray(orders) && orders.length > 0 ? orders : attendees),
    [attendees, orders]
  );
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sourceRows;
    return sourceRows.filter(
      (row) =>
        String(row.id || "").toLowerCase().includes(q) ||
        String(row.name || "").toLowerCase().includes(q) ||
        String(row.email || "").toLowerCase().includes(q)
    );
  }, [sourceRows, query]);

  return (
    <SectionCard
      title="Pesanan Acara Ini"
      subtitle={`Seluruh pesanan untuk ${event.title}.`}
    >
      <div className="mb-4 max-w-xs">
        <Input
          type="search"
          placeholder="Cari kode order atau pembeli..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-10 rounded-xl text-xs"
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <th className="py-3 pr-4">Kode</th>
              <th className="py-3 pr-4">Tanggal</th>
              <th className="py-3 pr-4">Pembeli</th>
              <th className="py-3 pr-4">Jenis Tiket</th>
              <th className="py-3 pr-4">Total</th>
              <th className="py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/70">
                <td className="py-3.5 pr-4 font-mono font-bold text-slate-700">{row.id}</td>
                <td className="py-3.5 pr-4 text-slate-500">{row.orderDate}</td>
                <td className="py-3.5 pr-4">
                  <div className="font-bold text-slate-900">{row.name}</div>
                  <div className="text-[11px] text-slate-400">{row.email}</div>
                </td>
                <td className="py-3.5 pr-4 text-slate-600">
                  {row.ticketType} • {row.qty} tiket
                </td>
                <td className="py-3.5 pr-4 font-bold text-slate-900">
                  {formatRupiah(row.total)}
                </td>
                <td className="py-3.5">
                  {(() => {
                    const statusKey = String(row.orderStatus || "DIBAYAR").toUpperCase();
                    const meta = ORDER_STATUS_BADGE[statusKey] || {
                      label: statusKey,
                      variant: "secondary",
                    };
                    return <Badge variant={meta.variant}>{meta.label}</Badge>;
                  })()}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                  Tidak ada pesanan yang cocok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

export function PesertaPanel({
  event,
  attendees,
  validationLogs = [],
  onRefreshLogs,
  onToggleCheckIn,
  onToggleMerchRedeem,
}) {
  const [query, setQuery] = useState("");
  const [scanCode, setScanCode] = useState("");
  const [scanMode, setScanMode] = useState("checkin"); // "checkin" | "redeem"
  const [scannerOpen, setScannerOpen] = useState(false);
  const [viewTab, setViewTab] = useState("peserta"); // "peserta" | "audit"
  const [logFilter, setLogFilter] = useState("ALL"); // "ALL" | "BERHASIL" | "DITOLAK"

  const eventHasMerchCatalog =
    (event?.addons || []).length > 0 ||
    (event?.ticketTypes || []).some(
      (ticket) => Array.isArray(ticket.includedItems) && ticket.includedItems.length > 0
    );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q)
    );
  }, [attendees, query]);

  const checkedInCount = attendees.filter((row) => row.checkedIn).length;
  const merchTotalCount = attendees.filter(
    (row) => row.hasMerch || eventHasMerchCatalog
  ).length;
  const merchRedeemedCount = attendees.filter((row) => row.merchRedeemed).length;
  const rejectedLogsCount = validationLogs.filter((l) => l.hasil === "DITOLAK").length;
  const filteredLogs = useMemo(() => {
    if (logFilter === "ALL") return validationLogs;
    return validationLogs.filter((l) => l.hasil === logFilter);
  }, [logFilter, validationLogs]);

  const handleExportLogsCsv = () => {
    if (!filteredLogs.length) {
      notify.info("Belum ada riwayat validasi untuk diekspor.");
      return;
    }
    const safeSlug = String(event.slug || event.id || "acara")
      .replace(/[^a-z0-9-_]/gi, "-")
      .slice(0, 40);
    downloadCsv({
      filename: `log-validasi-${safeSlug}-${formatFilenameDate()}.csv`,
      headers: [
        "No",
        "Waktu Pindai",
        "Kode Tiket",
        "Nama Pemegang",
        "Kategori Tiket",
        "No. Pesanan",
        "Metode",
        "Petugas Pemindai",
        "Hasil",
      ],
      rows: filteredLogs.map((log, idx) => [
        idx + 1,
        log.dipindaiLabel || "-",
        log.kodeQr || "-",
        log.namaPemegang || "-",
        log.kategoriTiket || "-",
        log.nomorPesanan || "-",
        log.metode === "OTOMATIS" ? "Kamera QR" : "Manual",
        log.pemindaiNama || "-",
        log.hasil === "BERHASIL" ? "Berhasil" : "Ditolak",
      ]),
    });
    notify.success("Riwayat validasi CSV berhasil diunduh.");
  };

  const processScanCode = async (rawCode, { metode = "MANUAL" } = {}) => {
    const trimmed = String(rawCode || "").trim();
    const code = trimmed.toLowerCase();
    if (!code) {
      return {
        status: "error",
        title: "Kode QR kosong",
        detail: "Masukkan atau pindai kode tiket terlebih dahulu.",
      };
    }

    const matched = attendees.find(
      (row) =>
        row.id.toLowerCase() === code ||
        row.id.toLowerCase().includes(code) ||
        String(row.orderId || "").toLowerCase() === code
    );

    if (scanMode === "checkin") {
      if (!matched) {
        return (
          (await onToggleCheckIn?.(trimmed, {
            metode,
            allowDirectServerScan: true,
          })) || {
            status: "error",
            title: "Tiket tidak ditemukan",
            detail: `Kode tiket "${trimmed}" tidak ditemukan pada acara ini.`,
          }
        );
      }
      if (matched.checkedIn) {
        notify.warning("Tiket sudah digunakan", {
          description: `${matched.name} (${matched.id}) telah tercatat check-in sebelumnya.`,
        });
        return {
          status: "warning",
          title: "Check-in Ditolak — Tiket Sudah Digunakan",
          detail: `${matched.name} · ${matched.ticketType} telah tercatat masuk sebelumnya. Mohon lakukan verifikasi ulang kepada peserta.`,
        };
      }
      return (
        (await onToggleCheckIn?.(matched.id, { metode })) || {
          status: "success",
          title: "Check-in Berhasil Dikonfirmasi",
          detail: `${matched.name} · ${matched.ticketType} — Peserta dipersilakan masuk.`,
        }
      );
    }

    if (!matched) {
      notify.error("Tiket tidak valid", {
        description: `Kode "${trimmed}" tidak terdaftar pada acara ini.`,
      });
      return {
        status: "error",
        title: "Tiket Tidak Terdaftar",
        detail: `Kode "${trimmed}" tidak ditemukan pada daftar peserta acara ini.`,
      };
    }

    if (!matched.hasMerch && !eventHasMerchCatalog) {
      notify.info("Tidak ada item merchandise", {
        description: `Tiket atas nama ${matched.name} tidak menyertakan merchandise.`,
      });
      return {
        status: "warning",
        title: "Merchandise Tidak Tersedia",
        detail: `Tiket atas nama ${matched.name} tidak menyertakan item merchandise.`,
      };
    }
    if (matched.merchRedeemed) {
      notify.warning("Merchandise sudah diambil", {
        description: `${matched.name} (${matched.id}) telah melakukan pengambilan sebelumnya.`,
      });
      return {
        status: "warning",
        title: "Redeem Ditolak — Merchandise Sudah Diambil",
        detail: `${matched.name} telah mengambil merchandise sebelumnya. Klaim ganda tidak diperbolehkan.`,
      };
    }
    onToggleMerchRedeem?.(matched.id);
    return {
      status: "success",
      title: "Pengambilan Merchandise Dikonfirmasi",
      detail: `${matched.name} · ${matched.ticketType} — Merchandise berhasil dicatat.`,
    };
  };

  const handleQuickScan = async (e) => {
    e.preventDefault();
    if (!scanCode.trim()) return;
    await processScanCode(scanCode, { metode: "MANUAL" });
    setScanCode("");
  };

  const handleExport = () => {
    if (!attendees.length) {
      notify.info("Belum ada data peserta untuk diekspor.");
      return;
    }

    const headers = [
      "No",
      "Kode Tiket",
      "No. Pesanan",
      "Nama Pemegang",
      "Email",
      "No. Identitas",
      "Jenis Tiket",
      "Status Tiket",
      "Status Check-in",
      "Merchandise",
      "Status Ambil Merch",
    ];
    const body = attendees.map((row, idx) => [
      idx + 1,
      row.id || "-",
      row.orderId || "-",
      row.name || "-",
      row.email || "-",
      row.identityNumber || "-",
      row.ticketType || "Tiket",
      row.ticketStatus || "aktif",
      row.checkedIn ? "Sudah Masuk" : "Belum Masuk",
      Array.isArray(row.merchItems) && row.merchItems.length
        ? row.merchItems.join(" | ")
        : "-",
      row.merchRedeemed
        ? "Sudah Diambil"
        : row.hasMerch || eventHasMerchCatalog
          ? "Belum Diambil"
          : "-",
    ]);

    const safeSlug = String(event.slug || event.id || "acara")
      .replace(/[^a-z0-9-_]/gi, "-")
      .slice(0, 40);
    downloadCsv({
      filename: `peserta-${safeSlug}-${formatFilenameDate()}.csv`,
      headers,
      rows: body,
    });
    notify.success("Data peserta CSV berhasil diunduh.");
  };

  return (
    <SectionCard
      title="Peserta, Check-in & Redeem Merchandise"
      subtitle="Satu kode QR untuk dua status terpisah: check-in pintu masuk & pengambilan merchandise di booth."
    >
      {/* Ringkasan cepat hari-H */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Total Pemegang Tiket</p>
          <p className="mt-0.5 text-lg font-black text-slate-900 tabular-nums">
            {attendees.length}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3">
          <p className="text-[11px] font-bold text-emerald-700">Sudah Check-in Masuk</p>
          <p className="mt-0.5 text-lg font-black text-emerald-800 tabular-nums">
            {checkedInCount} / {attendees.length}
          </p>
        </div>
        <div className="rounded-2xl border border-brand-200/80 bg-brand-50/50 px-4 py-3">
          <p className="text-[11px] font-bold text-brand-700">Merchandise Diambil</p>
          <p className="mt-0.5 text-lg font-black text-brand-800 tabular-nums">
            {merchRedeemedCount} / {merchTotalCount}
          </p>
        </div>
      </div>

      {/* Mode Pindai / Input Cepat Kode QR */}
      <form
        onSubmit={handleQuickScan}
        className="mb-5 rounded-2xl border border-brand-200/80 bg-brand-50/35 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-brand-700" aria-hidden="true" />
            <p className="text-xs font-extrabold text-slate-900">
              Pindai / Input Kode QR Cepat
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-200">
            <button
              type="button"
              onClick={() => setScanMode("checkin")}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                scanMode === "checkin"
                  ? "bg-brand-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Pintu Masuk (Check-in)
            </button>
            <button
              type="button"
              onClick={() => setScanMode("redeem")}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                scanMode === "redeem"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Booth Merch (Redeem)
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="text"
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            placeholder={
              scanMode === "checkin"
                ? "Ketik atau tempel kode QR tiket untuk Check-in..."
                : "Ketik atau tempel kode QR tiket untuk Redeem Merchandise..."
            }
            className="h-10 rounded-xl bg-white text-xs font-mono"
          />
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              rounded="xl"
              onClick={() => setScannerOpen(true)}
              leftIcon={<Camera className="h-4 w-4 text-brand-700" />}
              className="flex-1 bg-white sm:flex-none"
            >
              Scan Kamera QR
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="primary"
              rounded="xl"
              className="flex-1 sm:flex-none"
            >
              {scanMode === "checkin" ? "Proses Check-in" : "Proses Redeem"}
            </Button>
          </div>
        </div>
      </form>

      <QrCameraScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        scanMode={scanMode}
        onScanModeChange={setScanMode}
        onDetected={(code) => processScanCode(code, { metode: "OTOMATIS" })}
      />

      {/* Sub-tab Daftar Peserta vs Riwayat Validasi (Audit Log) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewTab("peserta")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
              viewTab === "peserta"
                ? "bg-white text-brand-700 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Daftar Peserta ({attendees.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab("audit")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
              viewTab === "audit"
                ? "bg-white text-brand-700 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Riwayat Validasi ({validationLogs.length})</span>
            {rejectedLogsCount > 0 && (
              <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-700">
                {rejectedLogsCount} ditolak
              </span>
            )}
          </button>
        </div>

        {viewTab === "audit" && (
          <div className="flex flex-wrap items-center gap-2">
            {onRefreshLogs && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="lg"
                onClick={onRefreshLogs}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Segarkan
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              rounded="lg"
              onClick={handleExportLogsCsv}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Ekspor Log CSV
            </Button>
          </div>
        )}
      </div>

      {viewTab === "audit" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "ALL", label: `Semua (${validationLogs.length})` },
              {
                id: "BERHASIL",
                label: `Berhasil (${validationLogs.filter((l) => l.hasil === "BERHASIL").length})`,
              },
              { id: "DITOLAK", label: `Ditolak (${rejectedLogsCount})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLogFilter(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  logFilter === item.id
                    ? "bg-brand-700 text-white"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4">Waktu Pindai</th>
                  <th className="py-3 pr-4">Kode Tiket</th>
                  <th className="py-3 pr-4">Pemegang</th>
                  <th className="py-3 pr-4">Metode</th>
                  <th className="py-3 pr-4">Petugas</th>
                  <th className="py-3 text-right">Hasil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 whitespace-nowrap text-xs font-semibold text-slate-600">
                      {log.dipindaiLabel}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs font-bold text-slate-800">
                      {log.kodeQr}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-bold text-slate-900">{log.namaPemegang}</div>
                      <div className="text-[11px] text-slate-400">
                        {log.kategoriTiket} · {log.nomorPesanan}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline">
                        {log.metode === "OTOMATIS" ? "Kamera QR" : "Manual"}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {log.pemindaiNama}
                    </td>
                    <td className="py-3 text-right">
                      <Badge variant={log.hasil === "BERHASIL" ? "success" : "destructive"}>
                        {log.hasil === "BERHASIL" ? "Berhasil" : "Ditolak"}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                      Belum ada riwayat pemindaian validasi tiket pada acara ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xs">
              <Input
                type="search"
                placeholder="Cari nama atau kode tiket..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-10 rounded-xl text-xs"
              />
            </div>
            <Button variant="outline" size="sm" rounded="lg" onClick={handleExport}>
              Ekspor CSV
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4">Kode</th>
                  <th className="py-3 pr-4">Pemegang Tiket</th>
                  <th className="py-3 pr-4">Jenis</th>
                  <th className="py-3 pr-4">Check-in</th>
                  <th className="py-3 pr-4">Merchandise</th>
                  <th className="py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const showMerchControl = row.hasMerch || eventHasMerchCatalog;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-mono font-bold text-slate-700">{row.id}</td>
                      <td className="py-3.5 pr-4">
                        <div className="font-bold text-slate-900">{row.name}</div>
                        <div className="text-[11px] text-slate-400">{row.email}</div>
                      </td>
                      <td className="py-3.5 pr-4 text-slate-600">{row.ticketType}</td>
                      <td className="py-3.5 pr-4">
                        <Badge variant={row.checkedIn ? "success" : "warning"}>
                          {row.checkedIn ? "Sudah masuk" : "Belum check-in"}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4">
                        {showMerchControl ? (
                          <div className="space-y-1">
                            <Badge variant={row.merchRedeemed ? "success" : "secondary"}>
                              {row.merchRedeemed ? "Merch Diambil" : "Belum Diambil"}
                            </Badge>
                            {Array.isArray(row.merchItems) && row.merchItems.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {row.merchItems.map((label, idx) => (
                                  <span
                                    key={`${row.id}-m-${idx}`}
                                    className="inline-flex rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700"
                                  >
                                    {label}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Tidak ada merch</span>
                        )}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            rounded="lg"
                            onClick={() => onToggleCheckIn?.(row.id)}
                          >
                            {row.checkedIn ? "Batal Hadir" : "Tandai Hadir"}
                          </Button>
                          {showMerchControl && (
                            <Button
                              size="sm"
                              variant={row.merchRedeemed ? "ghost" : "outline"}
                              rounded="lg"
                              onClick={() => onToggleMerchRedeem?.(row.id)}
                            >
                              {row.merchRedeemed ? "Batal Ambil" : "Tandai Diambil"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                      Belum ada peserta yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </SectionCard>
  );
}

export function LaporanPanel({
  event,
  attendees,
  organizationName = "Penyelenggara LMI Event",
}) {
  const [paidOrders, setPaidOrders] = useState([]);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const all = readOrders().filter(
        (order) =>
          order.status === "paid" &&
          event?.slug &&
          order.eventSlug === event.slug
      );
      setPaidOrders(all);
    });
    return () => {
      active = false;
    };
  }, [event?.slug]);

  const stats = getEventStats(event);
  const checkedIn = attendees.filter((row) => row.checkedIn).length;
  const methods = attendees.reduce((acc, row) => {
    acc[row.payment] = (acc[row.payment] || 0) + row.total;
    return acc;
  }, {});

  const merchRecap = summarizeMerchandiseVariants(
    event?.ticketTypes || [],
    paidOrders
  );
  const addonRecap = summarizeAddonSales(event?.addons || [], paidOrders);
  const totalAddonRevenue = addonRecap.reduce((sum, item) => sum + item.revenue, 0);
  const totalAddonSold = addonRecap.reduce((sum, item) => sum + item.soldQty, 0);

  const handleCopyMerchRecap = async () => {
    const lines = [
      `Rekap Varian Merchandise — ${event.title}`,
      ...merchRecap.map(
        (item) =>
          `• ${item.name} (Total: ${item.totalOrdered}): ${item.counts
            .map((c) => `${c.variant}=${c.count}`)
            .join(", ")}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      notify.toast("Ringkasan varian disalin ke clipboard.");
    } catch {
      notify.warning("Gagal menyalin otomatis. Silakan salin manual.");
    }
  };

  const dailySalesList = Array.isArray(event.dailySales)
    ? event.dailySales
    : Array.isArray(event.salesDaily)
      ? event.salesDaily
      : [];

  const handleExportEventCsv = () => {
    if (!attendees.length && !dailySalesList.length) {
      notify.info("Belum ada data laporan untuk diekspor.");
      return;
    }

    const safeSlug = String(event.slug || event.id || "acara")
      .replace(/[^a-z0-9-_]/gi, "-")
      .slice(0, 40);

    if (attendees.length > 0) {
      downloadCsv({
        filename: `laporan-${safeSlug}-${formatFilenameDate()}.csv`,
        headers: [
          "No",
          "Kode Tiket",
          "No. Pesanan",
          "Tanggal Pesan",
          "Nama Pemegang",
          "Email",
          "Kategori Tiket",
          "Metode Bayar",
          "Nominal (Rp)",
          "Status Check-in",
        ],
        rows: attendees.map((row, idx) => [
          idx + 1,
          row.id || "-",
          row.orderId || "-",
          row.orderDate || "-",
          row.name || "-",
          row.email || "-",
          row.ticketType || "Tiket",
          row.payment || "-",
          Number(row.total || 0),
          row.checkedIn ? "Sudah Masuk" : "Belum Masuk",
        ]),
      });
    } else {
      downloadCsv({
        filename: `laporan-${safeSlug}-${formatFilenameDate()}.csv`,
        headers: ["Tanggal", "Tiket Terjual", "Pendapatan (Rp)"],
        rows: dailySalesList.map((day) => [
          day.date || "-",
          Number(day.sold || 0),
          Number(day.revenue || 0),
        ]),
      });
    }
    notify.success("Laporan acara CSV berhasil diunduh.");
  };

  const handleExportEventPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportEoEventReportPdf({
        organizationName,
        event: {
          ...event,
          revenue: stats.revenue,
          statusLabel: getStatusLabel(event.status),
        },
        attendees,
        dailySales: dailySalesList,
        paymentMethods: methods,
      });
      notify.success("Laporan acara PDF berhasil diunduh.");
    } catch (err) {
      notify.error(err?.message || "Gagal membuat file PDF laporan acara.");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportMerchCsv = () => {
    if (!merchRecap.length) {
      notify.info("Belum ada data varian merchandise untuk diekspor.");
      return;
    }
    const safeSlug = String(event.slug || event.id || "acara")
      .replace(/[^a-z0-9-_]/gi, "-")
      .slice(0, 40);
    downloadCsv({
      filename: `rekap-varian-${safeSlug}-${formatFilenameDate()}.csv`,
      headers: ["No", "Merchandise", "Label Varian", "Varian", "Jumlah Pesanan"],
      rows: merchRecap
        .flatMap((item) =>
          item.counts.map((c) => [
            item.name,
            item.variantLabel,
            c.variant,
            Number(c.count || 0),
          ])
        )
        .map((cols, idx) => [idx + 1, ...cols]),
    });
    notify.success("CSV rekap varian merchandise berhasil diunduh.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="text-xs font-extrabold text-slate-900">
            Unduh Laporan Acara
          </p>
          <p className="text-[11px] text-slate-500">
            Ekspor rekap penjualan harian, metode bayar, dan daftar peserta dalam format CSV atau PDF.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={handleExportEventCsv}
            leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Ekspor CSV
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            rounded="xl"
            isLoading={exportingPdf}
            onClick={handleExportEventPdf}
            leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Ekspor PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { title: "Total Pendapatan", value: formatRupiah(stats.revenue) },
          { title: "Tiket Terjual", value: `${event.sold} tiket` },
          {
            title: "Tingkat Check-in",
            value: attendees.length
              ? `${Math.round((checkedIn / attendees.length) * 100)}%`
              : "0%",
          },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">{item.title}</p>
            <p className="mt-1 text-xl font-black text-slate-900">{item.value}</p>
          </div>
        ))}
      </div>

      <SectionCard
        title="Laporan Penjualan Harian"
        subtitle={`Rincian penjualan khusus ${event.title}.`}
      >
        <SalesChart
          data={
            Array.isArray(event.dailySales)
              ? event.dailySales
              : Array.isArray(event.salesDaily)
                ? event.salesDaily
                : []
          }
        />
        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Tanggal</th>
                <th className="py-3 pr-4">Tiket</th>
                <th className="py-3">Pendapatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(Array.isArray(event.dailySales)
                ? event.dailySales
                : Array.isArray(event.salesDaily)
                  ? event.salesDaily
                  : []
              ).map((day) => (
                <tr key={day.date} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-semibold text-slate-700">{day.date}</td>
                  <td className="py-3 pr-4 text-slate-600">{day.sold}</td>
                  <td className="py-3 font-bold text-slate-900">{formatRupiah(day.revenue)}</td>
                </tr>
              ))}
              {(Array.isArray(event.dailySales)
                ? event.dailySales
                : Array.isArray(event.salesDaily)
                  ? event.salesDaily
                  : []
              ).length === 0 && (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-xs text-slate-400">
                    Belum ada transaksi lunas pada acara ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Pendapatan per Metode Pembayaran" subtitle="Berdasarkan pesanan acara ini.">
        <div className="space-y-3">
          {Object.entries(methods).map(([method, total]) => (
            <div key={method} className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">{method}</span>
              <span className="font-bold text-slate-900">{formatRupiah(total)}</span>
            </div>
          ))}
        </div>
      </SectionCard>

      {merchRecap.length > 0 && (
        <SectionCard
          title="Rekap Varian Merchandise (Siap Kirim ke Vendor)"
          subtitle="Dihitung otomatis dari pilihan ukuran/varian peserta pada transaksi lunas."
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={handleCopyMerchRecap}
                leftIcon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Salin Ringkasan
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={handleExportMerchCsv}
                leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Unduh CSV Varian
              </Button>
            </div>

            <div className="space-y-3">
              {merchRecap.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                        <Shirt className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.variantLabel}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-brand-700 ring-1 ring-slate-200 tabular-nums">
                      Total: {item.totalOrdered} pcs
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
                    {item.counts.map((entry) => (
                      <div
                        key={entry.variant}
                        className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-center"
                      >
                        <p className="text-[11px] font-bold text-slate-500">
                          {entry.variant}
                        </p>
                        <p className="mt-0.5 text-base font-black text-slate-900 tabular-nums">
                          {entry.count}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SectionCard>
      )}

      {addonRecap.length > 0 && (
        <SectionCard
          title="Rekap Penjualan Merchandise Add-On"
          subtitle="Pantauan stok, varian, dan pendapatan tambahan dari katalog add-on berbayar."
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-brand-200 bg-brand-50/50 px-4 py-2.5">
                <p className="text-[11px] font-bold text-brand-700">Total Add-On Terjual</p>
                <p className="text-base font-black text-brand-900 tabular-nums">
                  {totalAddonSold} item
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 px-4 py-2.5">
                <p className="text-[11px] font-bold text-emerald-700">Pendapatan Add-On</p>
                <p className="text-base font-black text-emerald-900 tabular-nums">
                  {formatRupiah(totalAddonRevenue)}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {addonRecap.map((addon) => (
                <div
                  key={addon.id}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-extrabold text-slate-900">
                            {addon.name}
                          </p>
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                            {addon.pickupMode === "DELIVERY" ? (
                              <>
                                <Truck className="h-3 w-3" aria-hidden="true" />
                                Kurir
                              </>
                            ) : (
                              <>
                                <Package className="h-3 w-3" aria-hidden="true" />
                                Venue
                              </>
                            )}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {formatRupiah(addon.price)} / pcs • Terjual {addon.soldQty}
                          {addon.quota > 0 ? ` / ${addon.quota} stok` : ""}
                          {addon.remaining !== null ? ` (Sisa ${addon.remaining})` : ""}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-black text-slate-900 tabular-nums">
                      {formatRupiah(addon.revenue)}
                    </p>
                  </div>

                  {addon.variants.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-2">
                      {addon.variants.map((v) => (
                        <span
                          key={v.variant}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 tabular-nums"
                        >
                          {v.variant}: <span className="text-brand-700">{v.count}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </SectionCard>
      )}
    </div>
  );
}

export function PengaturanPanel({
  event,
  onEventChange,
  onDeleted,
  readOnly = false,
}) {
  const isLocked = readOnly || event?.status === "selesai";
  const handlePublish = async () => {
    const confirmed = await notify.confirm({
      title: "Publikasikan Acara?",
      html: `<p>Acara <strong>${event.title}</strong> akan dipublikasikan dan penjualan tiket dibuka.</p>`,
      confirmText: "Ya, Publikasikan",
      cancelText: "Batal",
    });
    if (confirmed) {
      onEventChange({ status: "aktif" });
      notify.success("Acara berhasil dipublikasikan.");
    }
  };

  const handleClose = async () => {
    const confirmed = await notify.confirm({
      title: "Tutup Penjualan?",
      html: "<p>Penjualan tiket akan dihentikan. Pesanan yang sudah masuk tetap diproses.</p>",
      confirmText: "Ya, Tutup",
      cancelText: "Batal",
      danger: true,
    });
    if (confirmed) {
      onEventChange({ status: "ditutup" });
      notify.success("Penjualan tiket ditutup.");
    }
  };

  const handleCancel = async () => {
    const confirmed = await notify.confirm({
      title: "Batalkan Acara?",
      html: "<p>Acara akan dibatalkan dan tidak lagi ditampilkan ke peserta.</p>",
      confirmText: "Ya, Batalkan",
      cancelText: "Batal",
      danger: true,
    });
    if (confirmed) {
      onEventChange({ status: "batal" });
      notify.success("Acara dibatalkan.");
    }
  };

  const handleDelete = async () => {
    const confirmed = await notify.confirm({
      title: "Hapus Draft?",
      html: "<p>Draft acara akan dihapus permanen dari daftar Acara Saya.</p>",
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (confirmed) {
      onDeleted();
      notify.success("Draft acara dihapus.");
    }
  };

  return (
    <div className="space-y-6">
      <SectionCard title="Status Acara" subtitle="Kelola siklus hidup acara ini.">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <div>
            <p className="text-xs font-semibold text-slate-500">Status saat ini</p>
            <p className="mt-1 text-lg font-black text-slate-900">
              {getStatusLabel(event.status)}
            </p>
          </div>
          <Badge variant={getStatusVariant(event.status)}>{getStatusLabel(event.status)}</Badge>
        </div>
      </SectionCard>

      <SectionCard
        title="Aksi Penyelenggara"
        subtitle={
          isLocked
            ? "Pengaturan perubahan status dikunci setelah acara selesai."
            : "Perubahan akan langsung tercermin di Acara Saya."
        }
      >
        {isLocked ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            Acara ini sudah berstatus <strong className="text-slate-800">Selesai</strong>,
            sehingga status publikasi, jadwal, dan penghapusan acara tidak dapat diubah lagi.
            Gunakan menu <strong>Laporan</strong> untuk melihat ringkasan transaksi atau{" "}
            <strong>Duplikat acara</strong> bila ingin membuat acara baru dari data ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Button variant="primary" rounded="xl" onClick={handlePublish}>
              Publikasikan
            </Button>
            <Button variant="outline" rounded="xl" onClick={handleClose}>
              Tutup Penjualan
            </Button>
            <Button variant="danger" rounded="xl" onClick={handleCancel}>
              Batalkan Acara
            </Button>
            <Button variant="ghost" rounded="xl" onClick={handleDelete}>
              Hapus Draft
            </Button>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
