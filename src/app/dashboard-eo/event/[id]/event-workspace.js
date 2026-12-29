"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  Copy,
  ExternalLink,
  Lock,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Trash2,
} from "lucide-react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import notify from "@/lib/sweetalert";
import { useRequireRole } from "@/lib/useRequireRole";
import {
  deleteEventById,
  duplicateEvent,
  getAttendeesByEvent,
  getEventById,
  getOrganization,
  getStatusLabel,
  getStatusVariant,
  setAttendeeCheckedIn,
  setAttendeeMerchRedeemed,
  updateEvent,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";
import {
  readOrders,
  setOrderTicketCheckIn,
  setOrderTicketMerchRedeemed,
} from "@/lib/booking-store";
import {
  deleteEvent as deleteWizardEvent,
  duplicateEventForWizard,
  getEventDraftServerSnapshot,
  getEventDraftSnapshot,
  patchEvent,
  subscribeEvents,
  toWorkspaceEvent,
} from "@/app/dashboard-eo/_data/event-wizard-store";
import { deleteBackendEvent, isEventEnded } from "@/features/events/api";
import { useClientNow } from "@/lib/use-client-now";
import { unpublishPublicEvent } from "@/lib/public-event-store";
import {
  buildDailySalesSeries,
  extractNumericRemoteEventId,
  getEoEventWorkspaceData,
  getEoOrders,
  getEoTickets,
  getEoTicketValidationLogs,
  mapApiPesananToEoOrderRows,
  mapApiTicketsToAttendeeRows,
  validateEoTicketCheckIn,
} from "@/features/events/eo-api";
import {
  InfoPanel,
  LaporanPanel,
  PengaturanPanel,
  PesananPanel,
  PesertaPanel,
  RingkasanPanel,
  TiketPanel,
} from "./event-panels";

const WIZARD_STATUS_MAP = {
  draft: "DRAFT",
  menunggu: "PENDING_REVIEW",
  aktif: "PUBLISHED",
  jeda: "PAUSED",
  ditutup: "PAUSED",
  selesai: "ENDED",
  batal: "CANCELLED",
};

function buildLiveOrderAttendees(slug) {
  if (!slug) return [];
  const orders = readOrders().filter(
    (order) => order.status === "paid" && order.eventSlug === slug
  );
  const rows = [];
  for (const order of orders) {
    const tickets = Array.isArray(order.tickets) && order.tickets.length
      ? order.tickets
      : [order.merchCode || `${order.id}-1`];
    const orderAddons = Array.isArray(order.addons) ? order.addons : [];
    const includedItems = Array.isArray(order.includedItems)
      ? order.includedItems
      : [];

    tickets.forEach((code, idx) => {
      const person = order.attendees?.[idx] || order.buyer || {};
      const merchItems = [];
      for (const item of includedItems) {
        const chosen = person?.merchChoices?.[item.id];
        merchItems.push(chosen ? `${item.name}: ${chosen}` : item.name);
      }
      // Lampirkan add-on level pesanan pada tiket pertama agar tidak terhitung ganda.
      if (idx === 0) {
        for (const addon of orderAddons) {
          const variantText = addon.variant ? ` (${addon.variant})` : "";
          merchItems.push(`${addon.name}${variantText} ×${addon.qty}`);
        }
      }
      const checkedIn = Boolean(order.checkedInTickets?.[code]);
      const merchRedeemed = Boolean(order.redeemedTickets?.[code]);

      rows.push({
        id: code,
        orderId: order.id,
        isLiveOrder: true,
        eventId: slug,
        name: person.name || order.buyer?.name || "Peserta",
        email: person.email || order.buyer?.email || "-",
        ticketType: order.ticketTypeName || "Tiket",
        qty: 1,
        total: Math.round(Number(order.total || 0) / Math.max(1, tickets.length)),
        payment: order.paymentMethod || "qris",
        orderDate: order.paidAt
          ? new Date(order.paidAt).toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
          : "-",
        ticketStatus: checkedIn ? "sudah masuk" : "aktif",
        checkedIn,
        merchRedeemed,
        merchItems,
        hasMerch: merchItems.length > 0,
      });
    });
  }
  return rows;
}

export default function EventWorkspace({ eventId, tab = "ringkasan" }) {
  const router = useRouter();
  const { user } = useRequireRole("organizer");
  const nowMs = useClientNow();

  const wizardRecord = useSyncExternalStore(
    subscribeEvents,
    () => getEventDraftSnapshot(eventId),
    getEventDraftServerSnapshot
  );
  const legacyEvent = getEventById(eventId);
  const localSource = wizardRecord ? toWorkspaceEvent(wizardRecord) : legacyEvent;
  const hasLocalSource = Boolean(localSource);
  const isWizard = Boolean(wizardRecord);
  const remoteNumericId =
    wizardRecord?.remoteId ?? extractNumericRemoteEventId(eventId);

  const [remoteState, setRemoteState] = useState({
    key: "",
    event: null,
    orders: [],
    attendees: [],
    validationLogs: [],
    dailySales: [],
    paidSold: 0,
    paidRevenue: 0,
    done: false,
  });
  const [reloadTick, setReloadTick] = useState(0);
  const [localEvent, setLocalEvent] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const [mockAttendees, setMockAttendees] = useState(() =>
    getAttendeesByEvent(eventId)
  );
  const [liveAttendees, setLiveAttendees] = useState([]);

  const remoteKey = `${eventId}:${remoteNumericId || ""}:${reloadTick}`;

  useEffect(() => {
    if (!user?.penyelenggaraId || !remoteNumericId) return undefined;
    let active = true;
    Promise.all([
      getEoOrders().catch(() => []),
      getEoTickets().catch(() => []),
      getEoTicketValidationLogs({ eventId: remoteNumericId, limit: 100 }).catch(
        () => ({ data: [] })
      ),
    ])
      .then(async ([allOrders, allTickets, validationRes]) => {
        if (!active) return;
        const matchingOrders = allOrders.filter(
          (o) => Number(o.eventId ?? o.event?.id) === Number(remoteNumericId)
        );
        const matchingTickets = allTickets.filter(
          (t) =>
            Number(t.itemPesanan?.pesanan?.event?.id) === Number(remoteNumericId)
        );
        const remoteWorkspace = !hasLocalSource
          ? await getEoEventWorkspaceData(remoteNumericId, {
              orders: matchingOrders,
            }).catch(() => null)
          : null;
        if (!active) return;

        const dailySales = buildDailySalesSeries(matchingOrders);
        const paidSold = dailySales.reduce((sum, d) => sum + Number(d.sold || 0), 0);
        const paidRevenue = dailySales.reduce((sum, d) => sum + Number(d.revenue || 0), 0);

        setRemoteState({
          key: remoteKey,
          event: remoteWorkspace,
          orders: mapApiPesananToEoOrderRows(matchingOrders, matchingTickets),
          attendees: mapApiTicketsToAttendeeRows(matchingTickets),
          validationLogs: Array.isArray(validationRes?.data)
            ? validationRes.data
            : [],
          dailySales,
          paidSold,
          paidRevenue,
          done: true,
        });
      })
      .catch(() => {
        if (!active) return;
        setRemoteState((prev) => ({ ...prev, key: remoteKey, done: true }));
      });

    return () => {
      active = false;
    };
  }, [hasLocalSource, remoteKey, remoteNumericId, user?.penyelenggaraId]);

  const remoteEvent =
    remoteState.key === remoteKey ? remoteState.event : null;
  const remoteDailySales =
    remoteState.key === remoteKey ? remoteState.dailySales : [];
  const remotePaidSold =
    remoteState.key === remoteKey ? remoteState.paidSold : 0;
  const remotePaidRevenue =
    remoteState.key === remoteKey ? remoteState.paidRevenue : 0;
  const remoteLoading = Boolean(
    !hasLocalSource && remoteNumericId && remoteState.key !== remoteKey
  );
  const baseEvent = localEvent ?? localSource ?? remoteEvent;
  const event =
    baseEvent && (remoteDailySales.length > 0 || remotePaidSold > 0)
      ? {
          ...baseEvent,
          dailySales:
            remoteDailySales.length > 0
              ? remoteDailySales
              : baseEvent.dailySales || [],
          salesDaily:
            remoteDailySales.length > 0
              ? remoteDailySales
              : baseEvent.salesDaily || [],
          sold: Math.max(Number(baseEvent.sold || 0), remotePaidSold),
          revenue: Math.max(Number(baseEvent.revenue || 0), remotePaidRevenue),
          balance: Math.max(Number(baseEvent.balance || 0), remotePaidRevenue),
        }
      : baseEvent;

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setLiveAttendees(buildLiveOrderAttendees(event?.slug));
    });
    return () => {
      active = false;
    };
  }, [event?.slug]);

  const serverAttendees =
    remoteState.key === remoteKey ? remoteState.attendees : [];
  const serverOrders =
    remoteState.key === remoteKey ? remoteState.orders : [];
  const validationLogs =
    remoteState.key === remoteKey ? remoteState.validationLogs : [];

  const dedupeById = (rows) => {
    const seen = new Set();
    const out = [];
    for (const r of rows) {
      if (!r || seen.has(r.id)) continue;
      seen.add(r.id);
      out.push(r);
    }
    return out;
  };

  const attendees = dedupeById([
    ...serverAttendees,
    ...liveAttendees,
    ...mockAttendees,
  ]);
  const workspaceOrders = dedupeById([
    ...serverOrders,
    ...liveAttendees,
    ...mockAttendees,
  ]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const orgProfile = user?.penyelenggaraId
    ? getOrganization(user.penyelenggaraId)
    : null;
  const bankVerified = Boolean(
    orgProfile?.bankVerification === "Terverifikasi" ||
      (!orgProfile?.bankVerification &&
        (orgProfile?.documents || []).some((doc) => doc.status === "Terverifikasi"))
  );

  const isOwned =
    Boolean(user?.penyelenggaraId) &&
    Number(event?.penyelenggaraId) === Number(user.penyelenggaraId);

  if (remoteLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-32 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!event || !isOwned) {
    return (
      <div className="rounded-3xl border border-slate-200/90 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <Icon name="ticket" className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-slate-900">
          Event tidak ditemukan
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Event yang Anda cari tidak tersedia atau bukan milik akun Anda.
        </p>
        <Button href="/dashboard-eo" variant="primary" rounded="xl" className="mt-5">
          Kembali ke Dashboard EO
        </Button>
      </div>
    );
  }

  const handleToggleCheckIn = async (
    ticketId,
    { metode = "MANUAL", allowDirectServerScan = false } = {}
  ) => {
    const cleanCode = String(ticketId || "").trim();
    const row = attendees.find((item) => item.id === cleanCode);

    if (!row) {
      if (!allowDirectServerScan || !remoteNumericId || !cleanCode) {
        notify.error("Tiket tidak valid", {
          description: `Kode "${cleanCode}" tidak terdaftar pada acara ini.`,
        });
        return {
          status: "error",
          title: "Tiket Tidak Terdaftar",
          detail: `Kode "${cleanCode}" tidak ditemukan pada daftar peserta acara ini.`,
        };
      }
      try {
        const res = await validateEoTicketCheckIn({ kodeQr: cleanCode, metode });
        const tiket = res?.data?.tiket;
        const holder = tiket?.namaPemegang || "Peserta";
        const tier = tiket?.itemPesanan?.kategoriTiket?.nama || "Tiket";
        setReloadTick((n) => n + 1);
        notify.success("Check-in berhasil dikonfirmasi", {
          description: `${holder} · ${tier} (${cleanCode})`,
        });
        return {
          status: "success",
          title: "Check-in Berhasil Dikonfirmasi",
          detail: `${holder} · ${tier} — Peserta dipersilakan masuk.`,
        };
      } catch (err) {
        const isConflict = err?.status === 409;
        const message =
          err?.message || "Validasi tiket tidak dapat diproses saat ini.";
        if (isConflict) {
          setReloadTick((n) => n + 1);
          notify.warning("Tiket sudah digunakan", {
            description: `${message} (${cleanCode})`,
          });
          return {
            status: "warning",
            title: "Check-in Ditolak — Tiket Sudah Digunakan",
            detail: `${message}. Mohon lakukan verifikasi ulang kepada peserta.`,
          };
        }
        notify.error("Validasi tiket gagal", {
          description: `${message} (${cleanCode})`,
        });
        return {
          status: "error",
          title: "Validasi Tiket Gagal",
          detail: message,
        };
      }
    }

    if (row.isServerTicket) {
      if (row.checkedIn) {
        notify.warning("Tiket sudah digunakan", {
          description: `${row.name} (${row.id}) telah tercatat check-in sebelumnya.`,
        });
        return {
          status: "warning",
          title: "Check-in Ditolak — Tiket Sudah Digunakan",
          detail: `${row.name} · ${row.ticketType} telah tercatat masuk sebelumnya. Mohon lakukan verifikasi ulang kepada peserta.`,
        };
      }
      try {
        await validateEoTicketCheckIn({ kodeQr: row.id, metode });
        setReloadTick((n) => n + 1);
        notify.success("Check-in berhasil dikonfirmasi", {
          description: `${row.name} · ${row.ticketType} (${row.id})`,
        });
        return {
          status: "success",
          title: "Check-in Berhasil Dikonfirmasi",
          detail: `${row.name} · ${row.ticketType} — Peserta dipersilakan masuk.`,
        };
      } catch (err) {
        const isConflict = err?.status === 409;
        const message =
          err?.message || "Validasi tiket tidak dapat diproses saat ini.";
        if (isConflict) {
          setReloadTick((n) => n + 1);
          notify.warning("Tiket sudah digunakan", {
            description: `${row.name} (${row.id}) telah tercatat check-in sebelumnya.`,
          });
          return {
            status: "warning",
            title: "Check-in Ditolak — Tiket Sudah Digunakan",
            detail: `${row.name} · ${row.ticketType} telah tercatat masuk sebelumnya. Mohon lakukan verifikasi ulang kepada peserta.`,
          };
        }
        notify.error("Validasi tiket gagal", {
          description: `${message} (${row.id})`,
        });
        return {
          status: "error",
          title: "Validasi Tiket Gagal",
          detail: message,
        };
      }
    }

    const nextState = !row.checkedIn;
    if (row.isLiveOrder) {
      setOrderTicketCheckIn(row.orderId, row.id, nextState);
      setLiveAttendees(buildLiveOrderAttendees(event?.slug));
    } else {
      setAttendeeCheckedIn(row.id, nextState);
      setMockAttendees(getAttendeesByEvent(eventId));
    }
    if (nextState) {
      notify.success("Check-in berhasil dikonfirmasi", {
        description: `${row.name} · ${row.ticketType} (${row.id})`,
      });
    } else {
      notify.info("Status check-in diperbarui", {
        description: `Kehadiran ${row.name} (${row.id}) dibatalkan.`,
      });
    }
    return {
      status: "success",
      title: nextState
        ? "Check-in Berhasil Dikonfirmasi"
        : "Status Check-in Diperbarui",
      detail: nextState
        ? `${row.name} · ${row.ticketType} — Peserta dipersilakan masuk.`
        : `Kehadiran ${row.name} dibatalkan.`,
    };
  };

  const handleToggleMerchRedeem = (ticketId) => {
    const row = attendees.find((item) => item.id === ticketId);
    if (!row) return;

    const nextState = !row.merchRedeemed;
    if (row.isLiveOrder) {
      setOrderTicketMerchRedeemed(row.orderId, row.id, nextState);
      setLiveAttendees(buildLiveOrderAttendees(event?.slug));
    } else {
      setAttendeeMerchRedeemed(ticketId, nextState);
      setMockAttendees(getAttendeesByEvent(eventId));
    }
    notify.toast(
      nextState
        ? `Merchandise ${row.name} (${ticketId}) ditandai sudah diambil.`
        : `Status ambil merchandise ${ticketId} dibatalkan.`
    );
  };

  const handleEventChange = (patch) => {
    setLocalEvent({ ...event, ...patch });
    if (isWizard) {
      const wizardPatch = {
        ...patch,
        updatedBy: user?.name || user?.email || "Penyelenggara",
      };
      if (patch.status && WIZARD_STATUS_MAP[patch.status]) {
        wizardPatch.status = WIZARD_STATUS_MAP[patch.status];
      }
      patchEvent(eventId, wizardPatch);
    } else {
      updateEvent(eventId, patch);
    }
  };

  const handleCopyLink = async () => {
    if (!event.slug) {
      notify.toast("Slug acara belum tersedia.");
      return;
    }
    const url = `${window.location.origin}/event/${event.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      notify.toast("Tautan acara disalin.");
    } catch {
      notify.toast(url);
    }
  };

  const handleDuplicate = () => {
    setMenuOpen(false);
    const copy = isWizard ? duplicateEventForWizard(eventId) : duplicateEvent(eventId);
    if (!copy) return;
    notify.toast(`Acara "${copy.title}" dibuat sebagai draft.`);
    router.push(`/dashboard-eo/event/${copy.id}/info`);
  };

  const handleTogglePause = async () => {
    setMenuOpen(false);
    const isPaused = event.status === "jeda" || event.status === "ditutup";
    const confirmed = await notify.confirm({
      title: isPaused ? "Lanjutkan penjualan tiket?" : "Jeda penjualan tiket?",
      text: isPaused
        ? "Penjualan tiket akan dibuka kembali untuk peserta."
        : "Penjualan tiket dijeda sementara. Pesanan yang sudah masuk tetap berlaku.",
      confirmText: isPaused ? "Ya, lanjutkan" : "Ya, jeda penjualan",
      cancelText: "Batal",
      danger: !isPaused,
    });
    if (!confirmed) return;
    handleEventChange({ status: isPaused ? "aktif" : "jeda" });
    notify.toast(isPaused ? "Penjualan tiket dibuka kembali." : "Penjualan tiket dijeda.");
  };

  const handleCancelEvent = async () => {
    setMenuOpen(false);
    const confirmed = await notify.confirm({
      title: "Batalkan acara ini?",
      text: `Acara "${event.title}" akan dibatalkan dan tidak lagi tampil di halaman publik.`,
      confirmText: "Ya, batalkan acara",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    handleEventChange({ status: "batal" });
    notify.toast("Acara dibatalkan.");
  };

  const handleDeleted = async () => {
    setMenuOpen(false);
    const confirmed = await notify.confirm({
      title: "Hapus acara ini?",
      text: `Acara "${event.title}" dan seluruh tiketnya akan dihapus. Tindakan ini tidak bisa dibatalkan.`,
      confirmText: "Ya, hapus acara",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    if (remoteNumericId) {
      try {
        await deleteBackendEvent(remoteNumericId);
      } catch (err) {
        notify.error(err?.message || "Gagal menghapus acara di server.");
        return;
      }
    }
    if (isWizard) deleteWizardEvent(eventId);
    else deleteEventById(eventId);
    unpublishPublicEvent({
      id: eventId,
      remoteId: remoteNumericId,
      slug: event?.slug,
    });
    notify.toast(`Acara "${event.title}" dihapus.`);
    router.push("/dashboard-eo/events");
  };

  const isEnded = Boolean(
    event.status === "selesai" ||
      (["aktif", "jeda", "ditutup"].includes(event.status) &&
        isEventEnded(event, nowMs))
  );
  const displayStatus = isEnded ? "selesai" : event.status;
  const isPublished = ["aktif", "jeda", "ditutup", "selesai"].includes(displayStatus);
  const canPauseToggle =
    !isEnded &&
    (event.status === "aktif" || event.status === "jeda" || event.status === "ditutup");
  const canCancel = !isEnded && event.status !== "draft" && event.status !== "batal";

  const shared = {
    event: { ...event, status: displayStatus },
    attendees,
    orders: workspaceOrders,
    validationLogs,
    onRefreshLogs: () => setReloadTick((n) => n + 1),
    onToggleCheckIn: handleToggleCheckIn,
    onToggleMerchRedeem: handleToggleMerchRedeem,
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard-eo/events"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-slate-900"
        >
          <Icon name="arrowLeft" className="h-4 w-4" />
          Acara Saya
        </Link>
      </div>

      <section className="flex flex-col gap-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
              {event.category}
            </span>
            <Badge variant={getStatusVariant(displayStatus)}>
              {getStatusLabel(displayStatus)}
            </Badge>
          </div>
          <h2 className="mt-1.5 truncate text-2xl font-black tracking-tight text-slate-900">
            {event.title || "Acara tanpa judul"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {event.date || "-"}
            {event.venue || event.city
              ? ` • ${[event.venue, event.city].filter(Boolean).join(", ")}`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEnded && (
            <Button
              variant="primary"
              size="sm"
              rounded="lg"
              className="min-h-10"
              href={
                isWizard || event.isServerEvent
                  ? `/dashboard-eo/event/${eventId}/edit?step=1`
                  : `/dashboard-eo/event/${eventId}/info`
              }
              leftIcon={<Icon name="edit" className="h-4 w-4" />}
            >
              Ubah info
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            rounded="lg"
            className="min-h-10"
            disabled={!isPublished || !event.slug}
            href={isPublished && event.slug ? `/event/${event.slug}` : undefined}
            title={!isPublished ? "Tersedia setelah acara terbit" : "Lihat halaman publik"}
            leftIcon={<ExternalLink className="h-4 w-4" />}
          >
            Lihat halaman publik
          </Button>
          <Button
            variant="outline"
            size="sm"
            rounded="lg"
            className="min-h-10"
            disabled={!event.slug}
            onClick={handleCopyLink}
            leftIcon={<Copy className="h-4 w-4" />}
          >
            Salin tautan
          </Button>

          <div ref={menuRef} className="relative">
            <Button
              variant="outline"
              size="sm"
              rounded="lg"
              className="min-h-10 px-2.5"
              aria-label="Aksi lainnya"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreVertical className="h-4 w-4" />
            </Button>

            {menuOpen && (
              <div className="absolute right-0 z-40 mt-1.5 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                <button
                  type="button"
                  onClick={handleDuplicate}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-brand-50 hover:text-brand-700"
                >
                  <Copy className="h-4 w-4 text-slate-400" />
                  Duplikat acara
                </button>
                {canPauseToggle && (
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-amber-50 hover:text-amber-700"
                  >
                    {event.status === "aktif" ? (
                      <>
                        <PauseCircle className="h-4 w-4 text-amber-500" />
                        Jeda penjualan
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-4 w-4 text-emerald-600" />
                        Lanjutkan penjualan
                      </>
                    )}
                  </button>
                )}
                {canCancel && (
                  <button
                    type="button"
                    onClick={handleCancelEvent}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <Ban className="h-4 w-4" />
                    Batalkan acara
                  </button>
                )}
                {event.status === "draft" && (
                  <button
                    type="button"
                    onClick={handleDeleted}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    Hapus draft
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Menu Tingkat 2 ada di sidebar kiri (lihat eo-dashboard-shell.js) */}

      {isEnded && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="text-slate-800">Acara telah selesai.</strong> Detail acara
            dikunci untuk menjaga keutuhan riwayat transaksi &amp; e-ticket peserta. Anda tetap
            dapat meninjau laporan, mengekspor data peserta, atau menggandakan acara ini sebagai
            acara baru.
          </p>
        </div>
      )}

      {tab === "ringkasan" && <RingkasanPanel {...shared} />}
      {tab === "info" && (
        <InfoPanel
          event={shared.event}
          isWizard={isWizard}
          bankVerified={bankVerified}
          user={user}
          readOnly={isEnded}
        />
      )}
      {tab === "tiket" && <TiketPanel event={shared.event} />}
      {tab === "pesanan" && <PesananPanel {...shared} />}
      {tab === "peserta" && <PesertaPanel {...shared} />}
      {tab === "laporan" && (
        <LaporanPanel
          {...shared}
          organizationName={
            orgProfile?.name || user?.name || "Penyelenggara LMI Event"
          }
        />
      )}
      {tab === "pengaturan" && (
        <PengaturanPanel
          event={shared.event}
          onEventChange={handleEventChange}
          onDeleted={handleDeleted}
          readOnly={isEnded}
        />
      )}
    </div>
  );
}
