"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  Copy,
  ExternalLink,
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
  updateEvent,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";
import {
  deleteEvent as deleteWizardEvent,
  duplicateEventForWizard,
  getEventDraftServerSnapshot,
  getEventDraftSnapshot,
  patchEvent,
  subscribeEvents,
  toWorkspaceEvent,
} from "@/app/dashboard-eo/_data/event-wizard-store";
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

export default function EventWorkspace({ eventId, tab = "ringkasan" }) {
  const router = useRouter();
  const { user } = useRequireRole("organizer");

  const wizardRecord = useSyncExternalStore(
    subscribeEvents,
    () => getEventDraftSnapshot(eventId),
    getEventDraftServerSnapshot
  );
  const legacyEvent = getEventById(eventId);
  const source = wizardRecord ? toWorkspaceEvent(wizardRecord) : legacyEvent;
  const isWizard = Boolean(wizardRecord);
  const [localEvent, setLocalEvent] = useState(null);
  const event = localEvent ?? source;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const [attendees, setAttendees] = useState(() =>
    getAttendeesByEvent(eventId)
  );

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
    source?.penyelenggaraId === user.penyelenggaraId;

  if (!source || !isOwned) {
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

  const handleToggleCheckIn = (orderId) => {
    const row = attendees.find((item) => item.id === orderId);
    if (!row) return;

    setAttendeeCheckedIn(orderId, !row.checkedIn);
    setAttendees(getAttendeesByEvent(eventId));
    notify.toast(`Status check-in ${orderId} diperbarui`);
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
    if (isWizard) deleteWizardEvent(eventId);
    else deleteEventById(eventId);
    notify.toast(`Acara "${event.title}" dihapus.`);
    router.push("/dashboard-eo/events");
  };

  const isPublished = ["aktif", "jeda", "ditutup", "selesai"].includes(event.status);
  const canPauseToggle = event.status === "aktif" || event.status === "jeda" || event.status === "ditutup";
  const canCancel = event.status !== "draft" && event.status !== "batal";

  const shared = { event, attendees, onToggleCheckIn: handleToggleCheckIn };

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
            <Badge variant={getStatusVariant(event.status)}>
              {getStatusLabel(event.status)}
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
          <Button
            variant="primary"
            size="sm"
            rounded="lg"
            className="min-h-[40px]"
            href={
              isWizard
                ? `/dashboard-eo/event/${eventId}/edit?step=1`
                : `/dashboard-eo/event/${eventId}/info`
            }
            leftIcon={<Icon name="edit" className="h-4 w-4" />}
          >
            Ubah info
          </Button>
          <Button
            variant="outline"
            size="sm"
            rounded="lg"
            className="min-h-[40px]"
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
            className="min-h-[40px]"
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
              className="min-h-[40px] px-2.5"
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

      {tab === "ringkasan" && <RingkasanPanel {...shared} />}
      {tab === "info" && (
        <InfoPanel
          event={event}
          isWizard={isWizard}
          bankVerified={bankVerified}
          user={user}
        />
      )}
      {tab === "tiket" && <TiketPanel event={event} />}
      {tab === "pesanan" && <PesananPanel {...shared} />}
      {tab === "peserta" && <PesertaPanel {...shared} />}
      {tab === "laporan" && <LaporanPanel {...shared} />}
      {tab === "pengaturan" && (
        <PengaturanPanel
          event={event}
          onEventChange={handleEventChange}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
