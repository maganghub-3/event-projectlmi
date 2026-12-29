"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import notify from "@/lib/sweetalert";
import { escapeHtml } from "@/lib/auth-utils";
import { downloadCsv, formatFilenameDate } from "@/lib/export-csv";
import { exportEoSummaryPdf } from "@/lib/export-pdf";
import { useRequireRole } from "@/lib/useRequireRole";
import {
  EO_TASKS,
  duplicateEvent,
  formatRupiah,
  getAttendeesSnapshot,
  getEventsSnapshot,
  getOrganization,
  getOrderStatus,
  getStatusLabel,
  getStatusVariant,
  setAttendeeCheckedIn,
  updateEvent,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";
import {
  computeEoFinanceSummary,
  createEoPayout,
  getActivePlatformFees,
  getEoDashboardOverviewData,
  getEoPayouts,
  validateEoTicketCheckIn,
} from "@/features/events/eo-api";
import { getPenyelenggaraById } from "@/features/organizers/api";
import { SalesChart } from "./event/[id]/event-panels";
import ProfileView from "./profile-view";
import { maskBankNumber } from "@/lib/organizer-profile-config";

const NEEDS_EO_API_SECTIONS = new Set([
  "ringkasan",
  "events",
  "transaksi",
  "pencairan",
  "laporan",
]);

function resolveOrderStatus(row) {
  if (row?.orderStatus) return String(row.orderStatus).toUpperCase();
  return getOrderStatus(row);
}

function getOrderStatusBadgeVariant(status) {
  if (status === "DIBAYAR") return "success";
  if (status === "MENUNGGU") return "warning";
  if (status === "DIBATALKAN") return "destructive";
  return "secondary";
}

function buildDistribution(rows, getLabel, getWeight = () => 1) {
  const counts = new Map();
  let total = 0;
  for (const row of rows) {
    const label = String(getLabel(row) || "").trim();
    if (!label || label === "-") continue;
    const weight = Math.max(0, Number(getWeight(row) || 0));
    if (weight <= 0) continue;
    counts.set(label, (counts.get(label) || 0) + weight);
    total += weight;
  }
  if (total <= 0) return [];
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({
      label,
      count,
      value: Math.round((count / total) * 100),
    }));
}

const ORDER_STATUS_DISPLAY = {
  DIBAYAR: "Dibayar",
  MENUNGGU: "Menunggu",
  DIBATALKAN: "Dibatalkan",
  KEDALUWARSA: "Kedaluwarsa",
};

function PageHeader({ label, title, description, children }) {
  return (
    <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-700 ring-1 ring-brand-200">
          {label}
        </span>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h2>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">{description}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </section>
  );
}

function MetricCards({ metrics }) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((m) => (
        <div
          key={m.title}
          className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${m.iconBg}`}>
              <Icon name={m.icon} className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
              {m.badge}
            </span>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">{m.title}</p>
            <p className="mt-1 text-xl font-black text-slate-900">{m.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{m.subtext}</p>
          </div>
        </div>
      ))}
    </section>
  );
}

export default function DashboardView({ section, initialTab }) {
  const { user } = useRequireRole("organizer");
  const ownerId = user?.penyelenggaraId;

  const [localEvents, setLocalEvents] = useState(() => getEventsSnapshot(ownerId));
  const [localAttendees, setLocalAttendees] = useState(() =>
    getAttendeesSnapshot().filter((row) =>
      getEventsSnapshot(ownerId).some((ev) => ev.id === row.eventId)
    )
  );
  const [reloadTick, setReloadTick] = useState(0);
  const [checkingInId, setCheckingInId] = useState(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const [apiState, setApiState] = useState({
    loadedKey: "",
    events: [],
    orderRows: [],
    rawOrders: [],
    dailySales: [],
    payouts: [],
    platformFees: [],
    organizerRemote: null,
    error: "",
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [eventQuery, setEventQuery] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [orderEvent, setOrderEvent] = useState("all");
  const [orderDate, setOrderDate] = useState("");
  const [tasks, setTasks] = useState(EO_TASKS);

  const needsApi = NEEDS_EO_API_SECTIONS.has(section);
  const targetKey = ownerId && needsApi ? `${ownerId}:${reloadTick}` : "";

  useEffect(() => {
    if (!targetKey) return;
    let active = true;
    const isFinanceSection = section === "pencairan";

    Promise.all([
      getEoDashboardOverviewData(),
      isFinanceSection ? getEoPayouts().catch(() => []) : Promise.resolve([]),
      isFinanceSection
        ? getActivePlatformFees().catch(() => [])
        : Promise.resolve([]),
      isFinanceSection && Number(ownerId) > 0
        ? getPenyelenggaraById(Number(ownerId)).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([data, payouts, platformFees, organizerRemote]) => {
        if (!active) return;
        setApiState({
          loadedKey: targetKey,
          events: data.events,
          orderRows: data.orderRows,
          rawOrders: data.rawOrders || [],
          dailySales: data.dailySales,
          payouts: Array.isArray(payouts) ? payouts : [],
          platformFees: Array.isArray(platformFees) ? platformFees : [],
          organizerRemote: organizerRemote || null,
          error: "",
        });
      })
      .catch((err) => {
        if (!active) return;
        setApiState((prev) => ({
          ...prev,
          loadedKey: targetKey,
          error: err?.message || "Gagal memuat data acara & pesanan dari server.",
        }));
      });
    return () => {
      active = false;
    };
  }, [ownerId, section, targetKey]);

  const isLoadingApi = Boolean(targetKey && apiState.loadedKey !== targetKey);

  const events = useMemo(() => {
    const seen = new Set();
    const merged = [];
    for (const ev of [...apiState.events, ...localEvents]) {
      if (!ev || seen.has(ev.id)) continue;
      seen.add(ev.id);
      merged.push(ev);
    }
    return merged;
  }, [apiState.events, localEvents]);

  const attendees = useMemo(() => {
    const seen = new Set();
    const merged = [];
    for (const row of [...apiState.orderRows, ...localAttendees]) {
      if (!row || seen.has(row.id)) continue;
      seen.add(row.id);
      merged.push(row);
    }
    return merged;
  }, [apiState.orderRows, localAttendees]);

  const totalSold = events.reduce((acc, ev) => acc + Number(ev.sold || 0), 0);
  const totalQuota = events.reduce((acc, ev) => acc + Number(ev.quota || 0), 0);
  const totalRevenue = events.reduce(
    (acc, ev) => acc + Number(ev.revenue ?? Number(ev.sold || 0) * Number(ev.price || 0)),
    0
  );
  const activeCount = events.filter((ev) => ev.status === "aktif").length;
  const totalBalance = events.reduce((acc, ev) => acc + Number(ev.balance || 0), 0);
  const paidOrderCount = attendees.filter((row) => resolveOrderStatus(row) === "DIBAYAR").length;

  const eventTitleById = new Map(events.map((ev) => [ev.id, ev.title]));

  const refreshLocalAttendees = () =>
    setLocalAttendees(
      getAttendeesSnapshot().filter((row) =>
        localEvents.some((ev) => ev.id === row.eventId)
      )
    );

  const handleToggleCheckIn = async (orderId) => {
    const row = attendees.find((item) => item.id === orderId);
    if (!row) return;

    if (row.isServerOrder) {
      const status = resolveOrderStatus(row);
      if (status !== "DIBAYAR") {
        notify.info("Check-in hanya tersedia untuk pesanan dengan status DIBAYAR.");
        return;
      }
      if (row.checkedIn) {
        notify.warning("Tiket sudah digunakan", {
          description: "Seluruh tiket pada pesanan ini telah tercatat check-in sebelumnya.",
        });
        return;
      }
      if (!row.firstTicketCode) {
        notify.info("Kode tiket belum tersedia", {
          description: "Buka halaman detail acara untuk memeriksa daftar peserta.",
        });
        return;
      }

      setCheckingInId(orderId);
      try {
        await validateEoTicketCheckIn({
          kodeQr: row.firstTicketCode,
          metode: "MANUAL",
        });
        setReloadTick((t) => t + 1);
        notify.success("Check-in berhasil dikonfirmasi", {
          description: `${row.name} (${row.firstTicketCode})`,
        });
      } catch (err) {
        if (err?.status === 409) {
          setReloadTick((t) => t + 1);
          notify.warning("Tiket sudah digunakan", {
            description: `${err?.message || "Tiket telah tercatat check-in sebelumnya."} (${row.firstTicketCode})`,
          });
        } else {
          notify.error("Validasi tiket gagal", {
            description: err?.message || "Gagal mencatat check-in peserta.",
          });
        }
      } finally {
        setCheckingInId(null);
      }
      return;
    }

    setAttendeeCheckedIn(orderId, !row.checkedIn);
    refreshLocalAttendees();
    notify.toast(`Status check-in ${orderId} diperbarui`);
  };

  const financeSummary = useMemo(
    () =>
      computeEoFinanceSummary({
        orders: apiState.rawOrders,
        payouts: apiState.payouts,
        platformFees: apiState.platformFees,
      }),
    [apiState.payouts, apiState.platformFees, apiState.rawOrders]
  );

  const handleRequestPayout = async (e) => {
    e?.preventDefault?.();
    if (submittingPayout) return;

    const amount = Number(String(payoutAmount || "").replace(/[^\d.]/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) {
      notify.error("Masukkan nominal penarikan yang valid (lebih dari Rp 0).");
      return;
    }
    if (amount > financeSummary.availableBalance) {
      notify.error(
        `Nominal melebihi saldo tersedia (${formatRupiah(financeSummary.availableBalance)}).`
      );
      return;
    }

    const remoteOrg = apiState.organizerRemote;
    const localOrg = getOrganization(ownerId);
    const bankName = remoteOrg?.namaBank || localOrg?.bank?.name || "";
    const bankNumber = remoteOrg?.nomorRekening || localOrg?.bank?.number || "";
    const bankHolder = remoteOrg?.namaPemilikRekening || localOrg?.bank?.holder || "";

    if (!bankName || !bankNumber || !bankHolder) {
      notify.warning(
        "Data rekening belum lengkap. Lengkapi rekening organisasi di menu Profil Organisasi terlebih dahulu."
      );
      return;
    }

    const confirmed = await notify.confirm({
      title: "Ajukan Penarikan Dana?",
      html: `<p>Dana sebesar <strong>${formatRupiah(amount)}</strong> akan diajukan ke rekening <strong>${escapeHtml(
        bankName
      )}</strong> (${escapeHtml(maskBankNumber(bankNumber))}) a.n. <strong>${escapeHtml(
        bankHolder
      )}</strong>.</p>`,
      confirmText: "Ya, Ajukan Penarikan",
      cancelText: "Batal",
    });
    if (!confirmed) return;

    setSubmittingPayout(true);
    try {
      await createEoPayout({ jumlah: amount });
      setPayoutAmount("");
      setReloadTick((t) => t + 1);
      notify.success("Pengajuan penarikan dana berhasil dikirim ke Super Admin.");
    } catch (err) {
      notify.error(err?.message || "Gagal mengajukan penarikan dana.");
    } finally {
      setSubmittingPayout(false);
    }
  };

  const refreshEvents = () => setLocalEvents(getEventsSnapshot(ownerId));

  const visibleEvents = events.filter((ev) => {
    const q = eventQuery.trim().toLowerCase();
    return (
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.status.toLowerCase().includes(q) ||
      ev.city.toLowerCase().includes(q)
    );
  });

  const orderRows = attendees.filter((row) => {
    const q = searchQuery.trim().toLowerCase();
    const evTitle = eventTitleById.get(row.eventId) ?? row.eventTitle ?? "";
    const searchOk =
      !q ||
      row.name.toLowerCase().includes(q) ||
      row.id.toLowerCase().includes(q) ||
      row.email.toLowerCase().includes(q) ||
      evTitle.toLowerCase().includes(q);
    const statusOk =
      orderStatus === "all" || resolveOrderStatus(row) === orderStatus;
    const eventOk = orderEvent === "all" || row.eventId === orderEvent;
    const dateOk =
      !orderDate || row.orderDate.toLowerCase().includes(orderDate.toLowerCase());
    return searchOk && statusOk && eventOk && dateOk;
  });

  const handleDuplicate = (event) => {
    duplicateEvent(event.id);
    refreshEvents();
    notify.toast(`Acara "${event.title}" diduplikat sebagai draft.`);
  };

  const handleCloseSales = async (event) => {
    const confirmed = await notify.confirm({
      title: "Tutup Penjualan?",
      html: `<p>Penjualan tiket <strong>${escapeHtml(event.title)}</strong> akan dihentikan.</p>`,
      confirmText: "Ya, Tutup",
      cancelText: "Batal",
      danger: true,
    });
    if (confirmed) {
      updateEvent(event.id, { status: "ditutup" });
      refreshEvents();
      notify.success("Penjualan tiket ditutup.");
    }
  };

  const exportOrdersCSV = () => {
    const sourceRows = section === "transaksi" ? orderRows : attendees;
    if (!sourceRows.length) {
      notify.info("Belum ada data pesanan untuk diekspor.");
      return;
    }

    const headers = [
      "No",
      "Kode Pesanan",
      "Tanggal",
      "Pembeli",
      "Email",
      "Acara",
      "Jenis Tiket",
      "Jumlah Tiket",
      "Metode Bayar",
      "Total (Rp)",
      "Status Pembayaran",
      "Check-in",
    ];
    const rows = sourceRows.map((row, idx) => {
      const status = resolveOrderStatus(row);
      return [
        idx + 1,
        row.id || "-",
        row.orderDate || "-",
        row.name || "-",
        row.email || "-",
        eventTitleById.get(row.eventId) ?? row.eventTitle ?? "-",
        row.ticketType || "Tiket",
        Number(row.qty || 1),
        row.payment || "-",
        Number(row.total || 0),
        ORDER_STATUS_DISPLAY[status] || status,
        row.checkedIn ? "Sudah Masuk" : "Belum Masuk",
      ];
    });

    downloadCsv({
      filename: `laporan-pesanan-eo-${formatFilenameDate()}.csv`,
      headers,
      rows,
    });
    notify.success("Laporan pesanan CSV berhasil diunduh.");
  };

  const exportSummaryPDF = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const org = ownerId ? getOrganization(ownerId) : null;
      const orgName = org?.name || user?.name || "Penyelenggara LMI Event";
      const paymentDistribution = buildDistribution(
        attendees.filter((row) => resolveOrderStatus(row) === "DIBAYAR"),
        (row) => row.payment || "Lainnya"
      );

      await exportEoSummaryPdf({
        organizationName: orgName,
        stats: {
          totalRevenue,
          totalSold,
          totalOrders: attendees.length,
          totalEvents: events.length,
        },
        events: events.map((ev) => ({
          ...ev,
          statusLabel: getStatusLabel(ev.status),
        })),
        orders: attendees.map((row) => {
          const status = resolveOrderStatus(row);
          return {
            ...row,
            eventTitle: eventTitleById.get(row.eventId) ?? row.eventTitle ?? "-",
            orderStatus: status,
            statusLabel: ORDER_STATUS_DISPLAY[status] || status,
          };
        }),
        paymentDistribution,
      });
      notify.success("Laporan PDF berhasil diunduh.");
    } catch (err) {
      notify.error(err?.message || "Gagal membuat file PDF laporan.");
    } finally {
      setExportingPdf(false);
    }
  };

  const createButton = (
    <Button
      href="/dashboard-eo/event/new"
      variant="primary"
      size="md"
      rounded="xl"
    >
      + Buat Acara Baru
    </Button>
  );

  const metrics = [
    {
      title: "Total Pendapatan Tiket",
      value: formatRupiah(totalRevenue),
      badge: `${paidOrderCount} lunas`,
      subtext: "dari pesanan terbayar",
      icon: "creditCard",
      iconBg: "bg-emerald-100 text-emerald-700",
    },
    {
      title: "Total Tiket Terjual",
      value: `${totalSold.toLocaleString("id-ID")} Tiket`,
      badge: `${Math.round((totalSold / Math.max(totalQuota, 1)) * 100)}% kuota`,
      subtext: `dari ${totalQuota.toLocaleString("id-ID")} kapasitas`,
      icon: "ticket",
      iconBg: "bg-brand-100 text-brand-700",
    },
    {
      title: "Event Aktif",
      value: `${activeCount} Event`,
      badge: `${events.length} total`,
      subtext: "sedang tayang",
      icon: "dashboard",
      iconBg: "bg-purple-100 text-purple-700",
    },
    {
      title: "Total Saldo Semua Event",
      value: formatRupiah(totalBalance),
      badge: totalBalance > 0 ? "Siap Cair" : "Belum Ada",
      subtext: "pencairan dilakukan per event",
      icon: "building",
      iconBg: "bg-amber-100 text-amber-700",
    },
  ];

  /* ------------------------------- RINGKASAN ------------------------------ */
  if (section === "ringkasan") {
    return (
      <div className="space-y-8">
        <PageHeader
          label="Dashboard Event Organizer"
          title="Ringkasan Performa Event Anda"
          description="Pantau penjualan tiket, event aktif, dan saldo penjualan Anda."
        >
          <Button variant="outline" size="md" rounded="xl" href="/dashboard-eo/berita">
            Cerita Event
          </Button>
          {createButton}
        </PageHeader>

        {apiState.error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            <span>{apiState.error}</span>
            <Button
              variant="outline"
              size="sm"
              rounded="lg"
              onClick={() => setReloadTick((t) => t + 1)}
            >
              Coba lagi
            </Button>
          </div>
        )}

        <MetricCards metrics={metrics} />

        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">Event Terbaru</h3>
              <p className="text-xs text-slate-500">Acara yang sedang Anda kelola.</p>
            </div>
            <Button variant="link" size="sm" rounded="lg" href="/dashboard-eo/events">
              Lihat semua
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {events.slice(0, 2).map((ev) => (
              <Link
                key={ev.id}
                href={`/dashboard-eo/event/${ev.id}`}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-brand-300"
              >
                <div>
                  <p className="text-sm font-extrabold text-slate-900">{ev.title}</p>
                  <p className="text-xs text-slate-500">
                    {ev.date} • {ev.sold} / {ev.quota} tiket
                  </p>
                </div>
                <Icon name="arrowRight" className="h-4 w-4 text-brand-600" />
              </Link>
            ))}
            {events.length === 0 && (
              <p className="text-xs text-slate-400">Belum ada acara yang dibuat.</p>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">Grafik Penjualan</h3>
              <p className="text-xs text-slate-500">Penjualan tiket lintas acara beberapa hari terakhir.</p>
            </div>
            <Button variant="link" size="sm" rounded="lg" href="/dashboard-eo/laporan">
              Lihat laporan
            </Button>
          </div>
          <SalesChart data={apiState.dailySales} />
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <h3 className="text-lg font-extrabold text-slate-900">Pesanan Terbaru</h3>
            <p className="text-xs text-slate-500">Pesanan masuk dari seluruh acara.</p>
            <div className="mt-4 divide-y divide-slate-100">
              {attendees.slice(0, 4).map((row) => {
                const status = resolveOrderStatus(row);
                return (
                  <div key={row.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">{row.name}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {row.id} • {eventTitleById.get(row.eventId) ?? row.eventTitle ?? "-"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={getOrderStatusBadgeVariant(status)}>{status}</Badge>
                      <span className="font-bold text-slate-800">{formatRupiah(row.total)}</span>
                    </div>
                  </div>
                );
              })}
              {attendees.length === 0 && (
                <p className="py-4 text-xs text-slate-400">
                  {isLoadingApi ? "Memuat pesanan dari server..." : "Belum ada pesanan masuk."}
                </p>
              )}
            </div>
            <Button variant="link" size="sm" rounded="lg" href="/dashboard-eo/transaksi" className="mt-2">
              Semua pesanan
            </Button>
          </section>

          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <h3 className="text-lg font-extrabold text-slate-900">Daftar Tugas</h3>
            <p className="text-xs text-slate-500">Yang perlu dilengkapi penyelenggara.</p>
            <div className="mt-4 space-y-2">
              {tasks.map((task) => (
                <label
                  key={task.id}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() =>
                      setTasks((prev) =>
                        prev.map((item) =>
                          item.id === task.id ? { ...item, done: !item.done } : item
                        )
                      )
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  <span className={task.done ? "text-slate-400 line-through" : "font-semibold text-slate-700"}>
                    {task.label}
                  </span>
                </label>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

  /* ------------------------------ EVENT SAYA ------------------------------ */
  if (section === "events") {
    return (
      <div className="space-y-8">
        <PageHeader
          label="Acara Saya"
          title="Kelola Acara Anda"
          description="Buka salah satu acara untuk mengelola tiket, pesanan, peserta, dan laporan."
        >
          {createButton}
        </PageHeader>

        <div className="max-w-sm">
          <Input
            type="search"
            placeholder="Cari acara atau status..."
            value={eventQuery}
            onChange={(e) => setEventQuery(e.target.value)}
            className="h-10 rounded-xl text-xs"
            aria-label="Cari acara"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleEvents.map((ev) => {
            const pct = Math.min(100, Math.round((ev.sold / Math.max(ev.quota, 1)) * 100));
            return (
              <div
                key={ev.id}
                className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow-md"
              >
                <Link href={`/dashboard-eo/event/${ev.id}`} className="group block space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                        {ev.category}
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900">{ev.title}</h3>
                      <p className="text-xs text-slate-500">
                        {ev.date} • {ev.venue}, {ev.city}
                      </p>
                    </div>
                    <Badge variant={getStatusVariant(ev.status)}>
                      {getStatusLabel(ev.status)}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">
                        Tiket Terjual: {ev.sold} / {ev.quota}
                      </span>
                      <span className="font-bold text-brand-700">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-linear-to-r from-brand-600 to-brand-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200/70 pt-2 text-xs">
                    <span className="text-slate-400">
                      Harga: <strong className="text-slate-800">{formatRupiah(ev.price)}</strong>
                    </span>
                    <span className="text-slate-400">
                      Omzet: <strong className="text-emerald-700">{formatRupiah(ev.sold * ev.price)}</strong>
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700">
                    Kelola acara
                    <Icon name="arrowRight" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    rounded="lg"
                    href={`/dashboard-eo/event/${ev.id}/info`}
                  >
                    Ubah
                  </Button>
                  <Button variant="ghost" size="sm" rounded="lg" onClick={() => handleDuplicate(ev)}>
                    Gandakan
                  </Button>
                  {ev.status === "aktif" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      rounded="lg"
                      onClick={() => handleCloseSales(ev)}
                    >
                      Tutup Penjualan
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {visibleEvents.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-400">
              Belum ada acara yang cocok. Klik &quot;+ Buat Acara Baru&quot; untuk memulai.
            </div>
          )}
        </div>
      </div>
    );
  }

  /* -------------------------- PENJUALAN & PESERTA ------------------------- */
  if (section === "transaksi") {
    return (
      <div className="space-y-8">
        <PageHeader
          label="Pesanan"
          title="Semua Pesanan"
          description="Pesanan dari seluruh acara, lengkap dengan filter status, tanggal, dan acara."
        >
          <Button
            variant="outline"
            size="md"
            rounded="xl"
            onClick={() => setReloadTick((t) => t + 1)}
            disabled={isLoadingApi}
          >
            {isLoadingApi ? "Memuat..." : "Segarkan"}
          </Button>
          <Button variant="outline" size="md" rounded="xl" onClick={exportOrdersCSV}>
            Ekspor CSV
          </Button>
        </PageHeader>

        {apiState.error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            <span>{apiState.error}</span>
            <Button
              variant="outline"
              size="sm"
              rounded="lg"
              onClick={() => setReloadTick((t) => t + 1)}
            >
              Coba lagi
            </Button>
          </div>
        )}

        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="mb-5 space-y-3">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">Daftar Pesanan</h3>
              <p className="text-xs text-slate-500">Cari dan saring pesanan masuk.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                type="search"
                placeholder="Cari nama, kode order, event..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 rounded-xl text-xs"
                aria-label="Cari pesanan"
              />
              <Select value={orderStatus} onValueChange={setOrderStatus}>
                <SelectTrigger
                  className="h-10 w-full rounded-xl border-slate-200 bg-white px-3 text-xs shadow-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-100"
                  aria-label="Filter status pesanan"
                >
                  <SelectValue placeholder="Semua status" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="all" className="text-xs">Semua status</SelectItem>
                  <SelectItem value="DIBAYAR" className="text-xs">Dibayar</SelectItem>
                  <SelectItem value="MENUNGGU" className="text-xs">Menunggu</SelectItem>
                  <SelectItem value="DIBATALKAN" className="text-xs">Dibatalkan</SelectItem>
                  <SelectItem value="KEDALUWARSA" className="text-xs">Kedaluwarsa</SelectItem>
                </SelectContent>
              </Select>
              <Select value={orderEvent} onValueChange={setOrderEvent}>
                <SelectTrigger
                  className="h-10 w-full rounded-xl border-slate-200 bg-white px-3 text-xs shadow-none focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-100"
                  aria-label="Filter acara"
                >
                  <SelectValue placeholder="Semua acara" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="all" className="text-xs">Semua acara</SelectItem>
                  {events.map((ev) => (
                    <SelectItem key={ev.id} value={String(ev.id)} className="text-xs">
                      {ev.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="text"
                placeholder="Cari tanggal (contoh: Des)"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="h-10 rounded-xl text-xs"
                aria-label="Filter tanggal pesanan"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4">Kode</th>
                  <th className="py-3 pr-4">Pembeli</th>
                  <th className="py-3 pr-4">Event</th>
                  <th className="py-3 pr-4">Tiket</th>
                  <th className="py-3 pr-4">Total</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Check-in</th>
                  <th className="py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orderRows.map((row) => {
                  const status = resolveOrderStatus(row);
                  const isPaid = status === "DIBAYAR";
                  const isBusy = checkingInId === row.id;
                  const eventName = eventTitleById.get(row.eventId) ?? row.eventTitle ?? "-";
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-mono font-bold text-slate-700">{row.id}</td>
                      <td className="py-3.5 pr-4">
                        <div className="font-bold text-slate-900">{row.name}</div>
                        <div className="text-[11px] text-slate-400">{row.email}</div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <Link
                          href={`/dashboard-eo/event/${row.eventId}`}
                          className="text-slate-600 hover:text-brand-700 hover:underline"
                        >
                          {eventName}
                        </Link>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-slate-700">{row.qty} tiket</div>
                        {row.ticketType && (
                          <div className="text-[11px] text-slate-400">{row.ticketType}</div>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 font-bold text-slate-900">
                        {formatRupiah(row.total)}
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant={getOrderStatusBadgeVariant(status)}>{status}</Badge>
                      </td>
                      <td className="py-3.5 pr-4">
                        {isPaid ? (
                          <Badge variant={row.checkedIn ? "success" : "warning"}>
                            {row.checkedIn ? "Sudah Hadir" : "Belum Check-in"}
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3.5 text-right">
                        {row.isServerOrder ? (
                          isPaid && !row.checkedIn && row.firstTicketCode ? (
                            <Button
                              size="sm"
                              variant="outline"
                              rounded="lg"
                              disabled={isBusy}
                              onClick={() => handleToggleCheckIn(row.id)}
                            >
                              {isBusy ? "Memproses..." : "Tandai Hadir"}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              rounded="lg"
                              href={`/dashboard-eo/event/${row.eventId}/peserta`}
                            >
                              Peserta
                            </Button>
                          )
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            rounded="lg"
                            onClick={() => handleToggleCheckIn(row.id)}
                          >
                            {row.checkedIn ? "Batalkan" : "Tandai Hadir"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {orderRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-xs text-slate-400">
                      {isLoadingApi
                        ? "Memuat daftar pesanan dari server..."
                        : attendees.length === 0
                          ? "Belum ada pesanan masuk untuk acara Anda."
                          : "Tidak ada pesanan yang cocok dengan filter Anda."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  /* -------------------------------- KEUANGAN ------------------------------ */
  if (section === "pencairan") {
    const remoteOrg = apiState.organizerRemote;
    const localOrg = getOrganization(ownerId);
    const bank = {
      name: remoteOrg?.namaBank || localOrg?.bank?.name || "",
      number: remoteOrg?.nomorRekening || localOrg?.bank?.number || "",
      holder: remoteOrg?.namaPemilikRekening || localOrg?.bank?.holder || "",
    };
    const bankComplete = Boolean(bank.name && bank.number && bank.holder);

    const PAYOUT_STATUS_META = {
      MENUNGGU: { label: "Menunggu Review", variant: "warning" },
      DISETUJUI: { label: "Disetujui", variant: "secondary" },
      DICAIRKAN: { label: "Dicairkan", variant: "success" },
      DITOLAK: { label: "Ditolak", variant: "destructive" },
    };

    return (
      <div className="space-y-8">
        <PageHeader
          label="Keuangan"
          title="Keuangan & Penarikan Dana"
          description="Pantau saldo riil penjualan tiket, ajukan penarikan ke rekening organisasi, dan cek status pencairan."
        >
          <Button
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={() => setReloadTick((t) => t + 1)}
          >
            Segarkan
          </Button>
        </PageHeader>

        {apiState.error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            {apiState.error}
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Saldo Tersedia",
              value: formatRupiah(financeSummary.availableBalance),
              tone: "text-emerald-700",
              sub: "siap diajukan penarikan",
            },
            {
              label: "Dalam Proses",
              value: formatRupiah(financeSummary.pendingAmount),
              tone: "text-amber-700",
              sub: "menunggu review / transfer",
            },
            {
              label: "Sudah Dicairkan",
              value: formatRupiah(financeSummary.withdrawnAmount),
              tone: "text-brand-700",
              sub: "total dana ditransfer",
            },
            {
              label: "Total Pendapatan Event",
              value: formatRupiah(financeSummary.grossEventRevenue),
              tone: "text-slate-900",
              sub: `${financeSummary.paidOrderCount} pesanan lunas (di luar infaq)`,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
            >
              <p className="text-xs font-semibold text-slate-500">{item.label}</p>
              <p className={`mt-1 text-2xl font-black tabular-nums ${item.tone}`}>
                {item.value}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">{item.sub}</p>
            </div>
          ))}
        </section>

        {/* Form Pengajuan Penarikan Dana */}
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Ajukan Penarikan Dana
              </h3>
              <p className="text-xs text-slate-500">
                Dana penjualan tiket (di luar infaq donasi) akan ditransfer ke rekening
                terdaftar organisasi setelah diverifikasi Super Admin.
              </p>
            </div>
            {financeSummary.availableBalance > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={() =>
                  setPayoutAmount(String(Math.floor(financeSummary.availableBalance)))
                }
              >
                Tarik Semua ({formatRupiah(financeSummary.availableBalance)})
              </Button>
            )}
          </div>

          {!bankComplete && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p>
                <strong>Rekening tujuan belum lengkap.</strong> Lengkapi nama bank,
                nomor rekening, dan nama pemilik rekening di Profil Organisasi sebelum
                mengajukan penarikan.
              </p>
              <Button
                href="/dashboard-eo/profil?tab=verifikasi"
                variant="outline"
                size="sm"
                rounded="xl"
                className="bg-white"
              >
                Lengkapi Rekening
              </Button>
            </div>
          )}

          <form
            onSubmit={handleRequestPayout}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
          >
            <div>
              <label
                htmlFor="eo-payout-amount"
                className="block text-xs font-bold text-slate-700"
              >
                Nominal Penarikan (Rp)
              </label>
              <Input
                id="eo-payout-amount"
                type="number"
                min={1}
                max={Math.floor(financeSummary.availableBalance) || undefined}
                step={1000}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                disabled={!bankComplete || financeSummary.availableBalance <= 0}
                placeholder={
                  financeSummary.availableBalance > 0
                    ? `Maksimal ${formatRupiah(financeSummary.availableBalance)}`
                    : "Belum ada saldo tersedia"
                }
                className="mt-1.5 h-11 rounded-xl text-sm font-bold"
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              rounded="xl"
              isLoading={submittingPayout}
              disabled={
                !bankComplete ||
                financeSummary.availableBalance <= 0 ||
                !Number(payoutAmount)
              }
              className="h-11"
            >
              Ajukan Penarikan
            </Button>
          </form>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Riwayat Penarikan Riil dari /api/penarikan-dana */}
          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Riwayat Penarikan Dana
                </h3>
                <p className="text-xs text-slate-500">
                  Data langsung dari sistem pencairan LMI Event.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                {apiState.payouts.length} pengajuan
              </span>
            </div>

            {isLoadingApi && apiState.payouts.length === 0 ? (
              <div className="mt-4 space-y-3">
                {[1, 2].map((n) => (
                  <div key={n} className="h-16 animate-pulse rounded-2xl bg-slate-100" />
                ))}
              </div>
            ) : apiState.payouts.length === 0 ? (
              <p className="mt-5 rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                Belum ada riwayat penarikan dana.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {apiState.payouts.map((row) => {
                  const meta = PAYOUT_STATUS_META[row.status] || {
                    label: row.status,
                    variant: "secondary",
                  };
                  return (
                    <div
                      key={row.id}
                      className="flex items-start justify-between gap-3 py-3.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-extrabold text-slate-900">
                          {row.code}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {row.namaBank} • {maskBankNumber(row.nomorRekening)} •{" "}
                          {row.diajukanLabel}
                        </p>
                        {row.catatan && (
                          <p className="mt-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
                            Catatan: {row.catatan}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-black text-slate-900 tabular-nums">
                          {formatRupiah(row.jumlah)}
                        </p>
                        <div className="mt-1">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="space-y-6">
            {/* Rekening Tujuan */}
            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-slate-900">
                  Rekening Tujuan Pencairan
                </h3>
                <Button
                  variant="link"
                  size="sm"
                  rounded="lg"
                  href="/dashboard-eo/profil?tab=verifikasi"
                >
                  Ubah
                </Button>
              </div>
              {bankComplete ? (
                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  <p>
                    <strong className="text-slate-900">{bank.name}</strong> •{" "}
                    <span className="font-mono font-semibold">
                      {maskBankNumber(bank.number)}
                    </span>
                  </p>
                  <p>a.n. {bank.holder}</p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-amber-700">
                  Belum diatur — silakan isi data rekening di Profil Organisasi.
                </p>
              )}
            </section>

            {/* Rincian Biaya Platform Aktif */}
            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-extrabold text-slate-900">
                Biaya Platform Aktif
              </h3>
              <p className="text-xs text-slate-500">
                Diterapkan otomatis sesuai pengaturan platform LMI Event.
              </p>
              <div className="mt-4 space-y-2 text-xs">
                {financeSummary.activeFees.length > 0 ? (
                  financeSummary.activeFees.map((fee) => (
                    <div
                      key={fee.id}
                      className="flex items-center justify-between border-b border-slate-100 pb-2"
                    >
                      <span className="text-slate-600">{fee.nama}</span>
                      <strong className="text-slate-900 tabular-nums">
                        {formatRupiah(fee.nilaiBiaya ?? fee.nominal ?? 0)}
                      </strong>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400">
                    Tidak ada potongan biaya platform aktif saat ini.
                  </p>
                )}
                {financeSummary.totalDonasi > 0 && (
                  <div className="flex items-center justify-between pt-1 text-emerald-700">
                    <span>Infaq Terkumpul (dikelola LMI)</span>
                    <strong className="tabular-nums">
                      {formatRupiah(financeSummary.totalDonasi)}
                    </strong>
                  </div>
                )}
              </div>
            </section>

            {/* Ringkasan Pendapatan per Acara */}
            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-extrabold text-slate-900">
                Pendapatan per Acara
              </h3>
              <div className="mt-3 divide-y divide-slate-100">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <Link
                      href={`/dashboard-eo/event/${ev.id}/laporan`}
                      className="truncate font-bold text-slate-800 hover:text-brand-700 hover:underline"
                    >
                      {ev.title}
                    </Link>
                    <strong className="shrink-0 text-slate-900 tabular-nums">
                      {formatRupiah(ev.revenue || 0)}
                    </strong>
                  </div>
                ))}
                {events.length === 0 && (
                  <p className="py-3 text-xs text-slate-400">Belum ada acara.</p>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------- LAPORAN ------------------------------- */
  if (section === "laporan") {
    return (
      <div className="space-y-8">
        <PageHeader
          label="Laporan"
          title="Laporan Penjualan Lintas Acara"
          description="Ringkasan performa seluruh acara, demografi pembeli, dan ekspor data."
        >
          <Button variant="outline" rounded="xl" onClick={exportOrdersCSV}>
            Ekspor CSV
          </Button>
          <Button
            variant="primary"
            rounded="xl"
            isLoading={exportingPdf}
            onClick={exportSummaryPDF}
          >
            Ekspor PDF
          </Button>
        </PageHeader>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Total Pendapatan", value: formatRupiah(totalRevenue) },
            { label: "Tiket Terjual", value: `${totalSold} tiket` },
            { label: "Total Pesanan", value: `${attendees.length} pesanan` },
            { label: "Jumlah Acara", value: `${events.length} acara` },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">{item.label}</p>
              <p className="mt-1 text-xl font-black text-slate-900">{item.value}</p>
            </div>
          ))}
        </section>

        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-extrabold text-slate-900">Grafik Penjualan Lintas Acara</h3>
          <p className="text-xs text-slate-500">Penjualan tiket dan pendapatan harian.</p>
          <div className="mt-4">
            <SalesChart data={apiState.dailySales} />
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-extrabold text-slate-900">Ringkasan Distribusi Transaksi</h3>
          <p className="text-xs text-slate-500">
            Dihitung langsung dari pesanan masuk lintas acara Anda.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                title: "Metode Bayar (Lunas)",
                unit: "pesanan",
                data: buildDistribution(
                  attendees.filter((row) => resolveOrderStatus(row) === "DIBAYAR"),
                  (row) => row.payment || "Lainnya"
                ),
              },
              {
                title: "Tiket Terjual per Acara",
                unit: "tiket",
                data: buildDistribution(
                  attendees.filter((row) => resolveOrderStatus(row) === "DIBAYAR"),
                  (row) => eventTitleById.get(row.eventId) ?? row.eventTitle ?? "Acara",
                  (row) => Number(row.qty || 1)
                ),
              },
              {
                title: "Status Pesanan",
                unit: "pesanan",
                data: buildDistribution(
                  attendees,
                  (row) =>
                    ORDER_STATUS_DISPLAY[resolveOrderStatus(row)] ||
                    resolveOrderStatus(row)
                ),
              },
            ].map((group) => (
              <div key={group.title} className="space-y-3">
                <p className="text-xs font-bold text-slate-700">{group.title}</p>
                {group.data.length > 0 ? (
                  group.data.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-slate-600">{item.label}</span>
                        <span className="shrink-0 font-bold text-slate-800">
                          {item.value}% ({item.count} {group.unit})
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-brand-600"
                          style={{ width: `${item.value}%` }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
                    Belum ada data transaksi.
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  /* --------------------------- PROFIL ORGANISASI -------------------------- */
  if (section === "profil") {
    return (
      <ProfileView
        ownerId={ownerId}
        actorName={user?.name}
        accountEmail={user?.email || ""}
        initialTab={initialTab}
      />
    );
  }
  /* -------------------------------- BANTUAN ------------------------------- */
  if (section === "bantuan") {
    const faqs = [
      {
        q: "Bagaimana cara membuat acara baru?",
        a: "Buka menu Acara Saya, klik '+ Buat Acara Baru', lalu ikuti empat langkah: info dasar, tiket, pratinjau, dan publikasi. Draft tersimpan otomatis di setiap langkah.",
      },
      {
        q: "Di mana saya melihat penjualan tiket?",
        a: "Buka menu Ringkasan untuk grafik lintas acara, atau buka salah satu acara lalu pilih menu Ringkasan / Laporan di sidebar.",
      },
      {
        q: "Bagaimana cara mencairkan dana?",
        a: "Buka menu Keuangan, lalu klik 'Ajukan Pencairan' pada acara yang saldonya tersedia. Riwayat penarikan juga tersedia di halaman yang sama.",
      },
      {
        q: "Bagaimana cara menggandakan acara?",
        a: "Pada menu Acara Saya, klik tombol 'Gandakan' pada kartu acara. Salinan akan tersimpan sebagai draft.",
      },
    ];

    return (
      <div className="space-y-8">
        <PageHeader
          label="Bantuan"
          title="Pusat Bantuan Penyelenggara"
          description="Jawaban atas pertanyaan yang paling sering diajukan EO."
        />

        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="divide-y divide-slate-100">
            {faqs.map((faq) => (
              <details key={faq.q} className="group py-4">
                <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-bold text-slate-800">
                  {faq.q}
                  <Icon name="chevronDown" className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-xs leading-relaxed text-slate-500">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-brand-200 bg-brand-50/60 p-6">
          <h3 className="text-lg font-extrabold text-slate-900">Masih butuh bantuan?</h3>
          <p className="mt-1 text-xs text-slate-600">
            Hubungi tim LMI melalui halaman Hubungi Kami.
          </p>
          <Button variant="primary" rounded="xl" href="/hubungi-kami" className="mt-4">
            Hubungi Kami
          </Button>
        </section>
      </div>
    );
  }

  /* -------------------------------- PANDUAN ------------------------------- */
  return (
    <div className="space-y-8">
      <PageHeader
        label="Panduan EO"
        title="Alur Sukses Penyelenggaraan Event"
        description="Langkah singkat mengelola acara dari pembuatan hingga pencairan dana."
      />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          {
            icon: "news",
            title: "1. Siapkan Acara",
            text: "Buat acara lewat wizard 4 langkah: info dasar, tiket, pratinjau, lalu publikasikan.",
            href: "/dashboard-eo/events",
            action: "Kelola Acara",
          },
          {
            icon: "ticket",
            title: "2. Atur Tiket",
            text: "Tentukan jenis tiket, harga, kuota, dan periode penjualan pada menu Tiket di dalam acara.",
            href: "/dashboard-eo/events",
            action: "Lihat Acara",
          },
          {
            icon: "users",
            title: "3. Check-in Peserta",
            text: "Gunakan menu Peserta & Check-in untuk memvalidasi e-ticket dan menandai kehadiran.",
            href: "/dashboard-eo/transaksi",
            action: "Lihat Peserta",
          },
          {
            icon: "wallet",
            title: "4. Cairkan Dana",
            text: "Setelah acara selesai, ajukan pencairan saldo dari menu Pencairan Dana.",
            href: "/dashboard-eo/pencairan",
            action: "Pencairan Dana",
          },
        ].map((item) => (
          <div key={item.title} className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
              <Icon name={item.icon} className="h-5 w-5" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{item.title}</h3>
            <p className="text-xs leading-relaxed text-slate-500">{item.text}</p>
            <Button variant="link" size="sm" rounded="lg" href={item.href}>
              {item.action}
            </Button>
          </div>
        ))}
      </section>
    </div>
  );
}
