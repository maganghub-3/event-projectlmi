"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import notify from "@/lib/sweetalert";
import { useRequireRole } from "@/lib/useRequireRole";
import {
  duplicateEvent as duplicateLegacyEvent,
  getEventsSnapshot,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";
import {
  deleteEvent as deleteLocalWizardEvent,
  duplicateEventForWizard,
  listEventsServerSnapshot,
  listEventsSnapshot,
  subscribeEvents,
} from "@/app/dashboard-eo/_data/event-wizard-store";
import { formatDateTimeId } from "@/lib/schemas/event-wizard";
import {
  buildEventSlug,
  deleteBackendEvent,
  getMyEvents,
  isEventEnded,
} from "@/features/events/api";
import { useClientNow } from "@/lib/use-client-now";
import { unpublishPublicEvent } from "@/lib/public-event-store";

const STATUS_META = {
  DRAFT: { label: "Draft", variant: "warning" },
  PENDING_REVIEW: { label: "Menunggu tinjauan", variant: "warning" },
  PUBLISHED: { label: "Diterbitkan", variant: "success" },
  PUBLISH: { label: "Diterbitkan", variant: "success" },
  ENDED: { label: "Selesai", variant: "secondary" },
  CANCELLED: { label: "Dibatalkan", variant: "destructive" },
  DIHAPUS: { label: "Dihapus", variant: "destructive" },
  draft: { label: "Draft", variant: "warning" },
  aktif: { label: "Aktif", variant: "success" },
  ditutup: { label: "Selesai", variant: "secondary" },
  batal: { label: "Dibatalkan", variant: "destructive" },
};

const FILTERS = [
  { id: "semua", label: "Semua" },
  { id: "DRAFT", label: "Draft" },
  { id: "PENDING_REVIEW", label: "Menunggu" },
  { id: "PUBLISHED", label: "Diterbitkan" },
  { id: "ENDED", label: "Selesai" },
  { id: "CANCELLED", label: "Dibatalkan" },
];

function effectiveStatusOf(event, nowMs = 0) {
  const raw = String(event?.status || "");
  if (["PUBLISHED", "PUBLISH", "aktif"].includes(raw) && isEventEnded(event, nowMs)) {
    return "ENDED";
  }
  return raw;
}

function statusOf(event, nowMs = 0) {
  const status = effectiveStatusOf(event, nowMs);
  return (
    STATUS_META[status] ?? {
      label: String(status || "-"),
      variant: "secondary",
    }
  );
}

function mapRemoteEoEvent(apiEvent) {
  return {
    id: `api-${apiEvent.id}`,
    remoteId: apiEvent.id,
    penyelenggaraId: apiEvent.penyelenggaraId,
    title: apiEvent.nama || "Acara tanpa judul",
    slug: buildEventSlug(apiEvent),
    category: apiEvent.kategoriEvent?.label || "Acara",
    venueName: apiEvent.lokasi || "",
    city: apiEvent.kota || "",
    startAt: apiEvent.mulaiPada || "",
    endAt: apiEvent.selesaiPada || "",
    timezone: apiEvent.timezone || "Asia/Jakarta",
    status: apiEvent.status === "PUBLISH" ? "PUBLISHED" : apiEvent.status || "DRAFT",
    isRemoteOnly: true,
  };
}

export default function EventsView() {
  const { user, loading } = useRequireRole("organizer");
  const nowMs = useClientNow();
  const ownerId = user?.penyelenggaraId;
  const [filter, setFilter] = useState("semua");
  const [query, setQuery] = useState("");
  const [remoteState, setRemoteState] = useState({
    ownerId: null,
    items: [],
    done: false,
  });
  const [deletingKey, setDeletingKey] = useState("");

  useEffect(() => {
    if (loading || !ownerId) return undefined;
    let active = true;
    getMyEvents()
      .then((list) => {
        if (!active) return;
        setRemoteState({
          ownerId,
          items: Array.isArray(list) ? list.map(mapRemoteEoEvent) : [],
          done: true,
        });
      })
      .catch(() => {
        if (!active) return;
        setRemoteState((prev) => ({
          ownerId,
          items: prev.ownerId === ownerId ? prev.items : [],
          done: true,
        }));
      });
    return () => {
      active = false;
    };
  }, [loading, ownerId]);

  const remoteEvents = useMemo(
    () => (remoteState.ownerId === ownerId ? remoteState.items : []),
    [ownerId, remoteState]
  );
  const remoteLoading = Boolean(
    !loading && ownerId && (remoteState.ownerId !== ownerId || !remoteState.done)
  );

  const wizardEvents = useSyncExternalStore(
    subscribeEvents,
    () => listEventsSnapshot(ownerId),
    listEventsServerSnapshot
  );
  const legacyEvents = useMemo(
    () => (loading || !ownerId ? [] : getEventsSnapshot(ownerId)),
    [loading, ownerId]
  );

  const events = useMemo(() => {
    const seenIds = new Set();
    const seenRemoteIds = new Set();
    const combined = [...wizardEvents, ...remoteEvents, ...legacyEvents];

    return combined
      .filter((event) => {
        if (event.status === "DIHAPUS") return false;
        if (event.remoteId != null) {
          const rKey = String(event.remoteId);
          if (seenRemoteIds.has(rKey)) return false;
          seenRemoteIds.add(rKey);
        }
        if (seenIds.has(event.id)) return false;
        seenIds.add(event.id);
        return true;
      })
      .filter((event) => {
        if (filter === "semua") return true;
        const effective = effectiveStatusOf(event, nowMs);
        if (filter === "PUBLISHED") {
          return ["PUBLISHED", "PUBLISH", "aktif"].includes(effective);
        }
        if (filter === "ENDED") {
          return ["ENDED", "ditutup", "selesai"].includes(effective);
        }
        return (
          effective === filter ||
          String(effective).toLowerCase() === filter.toLowerCase()
        );
      })
      .filter((event) => {
        const needle = query.trim().toLowerCase();
        if (!needle) return true;
        return (
          String(event.title || "").toLowerCase().includes(needle) ||
          String(event.city || "").toLowerCase().includes(needle) ||
          statusOf(event, nowMs).label.toLowerCase().includes(needle)
        );
      });
  }, [filter, legacyEvents, nowMs, query, remoteEvents, wizardEvents]);

  const handleDuplicate = (event) => {
    const result = String(event.id).startsWith("evt-w-")
      ? duplicateEventForWizard(event.id)
      : duplicateLegacyEvent(event.id);
    if (!result) {
      notify.error("Acara tidak dapat digandakan.");
      return;
    }
    notify.success("Acara berhasil digandakan sebagai draft.");
  };

  const handleDelete = async (event) => {
    const ok = await notify.confirm({
      title: "Hapus acara ini?",
      text: `Acara "${event.title || "tanpa judul"}" akan dihapus dari daftar aktif Anda.`,
      confirmText: "Ya, hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!ok) return;

    setDeletingKey(String(event.id));
    try {
      if (event.remoteId) {
        await deleteBackendEvent(event.remoteId);
      }
      if (
        String(event.id).startsWith("evt-w-") ||
        String(event.id).startsWith("api-")
      ) {
        deleteLocalWizardEvent(event.id);
      }
      unpublishPublicEvent({
        id: event.id,
        remoteId: event.remoteId,
        slug: event.slug,
      });
      setRemoteState((prev) => ({
        ...prev,
        items: prev.items.filter(
          (item) => String(item.remoteId) !== String(event.remoteId)
        ),
      }));
      notify.success("Acara berhasil dihapus.");
    } catch (err) {
      notify.error(err?.message || "Gagal menghapus acara.");
    } finally {
      setDeletingKey("");
    }
  };

  const editHref = (event) => {
    if (
      String(event.id).startsWith("evt-w-") ||
      String(event.id).startsWith("api-") ||
      event.isRemoteOnly
    ) {
      return `/dashboard-eo/event/${event.id}/edit?step=1`;
    }
    return `/dashboard-eo/event/${event.id}/info`;
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-32 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-700 ring-1 ring-brand-200">
            Acara Saya
          </span>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Kelola Acara Anda
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Buat, periksa, dan kelola seluruh acara organisasi Anda.
          </p>
        </div>
        <Button
          href="/dashboard-eo/event/new"
          variant="primary"
          rounded="xl"
          className="min-h-11"
          leftIcon={<Icon name="plus" className="h-4 w-4" />}
        >
          Buat Acara Baru
        </Button>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={`min-h-11 rounded-full px-4 text-xs font-bold transition cursor-pointer ${
                filter === item.id
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-white text-slate-500 ring-1 ring-slate-200 hover:text-brand-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="max-w-sm">
          <Input
            type="search"
            placeholder="Cari acara atau kota..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-11 rounded-xl text-xs"
            aria-label="Cari acara"
          />
        </div>
      </section>

      {remoteLoading && events.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2" aria-busy="true">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Icon name="ticket" className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-base font-extrabold text-slate-900">
            Belum ada acara
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Klik &quot;Buat Acara Baru&quot; untuk membuat draft pertama Anda.
          </p>
          <Button
            href="/dashboard-eo/event/new"
            variant="outline"
            rounded="xl"
            className="mt-5"
          >
            Buat Acara Baru
          </Button>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {events.map((event) => {
            const effectiveStatus = effectiveStatusOf(event, nowMs);
            const isEnded = effectiveStatus === "ENDED";
            const status = statusOf(event, nowMs);
            const when = event.startAt
              ? formatDateTimeId(event.startAt, event.timezone || "Asia/Jakarta")
              : event.date || "Jadwal belum diisi";
            const isWizard = String(event.id).startsWith("evt-w-");
            const isPublished = ["PUBLISHED", "PUBLISH", "aktif"].includes(event.status);
            const primaryHref = `/dashboard-eo/event/${event.id}`;

            return (
              <article
                key={event.id}
                className={`space-y-4 rounded-2xl border p-5 shadow-sm transition hover:shadow-md ${
                  isEnded
                    ? "border-slate-200/80 bg-slate-50/60 hover:border-slate-300"
                    : "border-slate-200/90 bg-white hover:border-brand-300"
                }`}
              >
                <Link
                  href={primaryHref}
                  className="group flex items-start justify-between gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  aria-label={`Kelola ${event.title || "acara"}`}
                >
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                      {event.category || "Acara"}
                    </span>
                    <h3 className="mt-1 truncate text-base font-extrabold text-slate-900">
                      {event.title || "Acara baru tanpa judul"}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {when} • {event.venueName || event.venue || "Tempat belum diisi"}
                      {event.city ? `, ${event.city}` : ""}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-brand-700">
                      {isEnded ? "Lihat laporan & peserta" : "Kelola acara & peserta"}
                      <Icon
                        name="arrowRight"
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      />
                    </span>
                  </div>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </Link>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
                  {isEnded ? (
                    <Button
                      variant="outline"
                      size="sm"
                      rounded="lg"
                      href={`/dashboard-eo/event/${event.id}/laporan`}
                    >
                      Lihat laporan
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" rounded="lg" href={editHref(event)}>
                      Ubah
                    </Button>
                  )}
                  {isPublished && event.slug && (
                    <Button
                      variant="outline"
                      size="sm"
                      rounded="lg"
                      href={`/event/${event.slug}`}
                    >
                      Lihat publik
                    </Button>
                  )}
                  {!event.isRemoteOnly && (
                    <Button
                      variant="ghost"
                      size="sm"
                      rounded="lg"
                      onClick={() => handleDuplicate(event)}
                    >
                      Gandakan
                    </Button>
                  )}
                  {!isEnded && (
                    <Button
                      variant="ghost"
                      size="sm"
                      rounded="lg"
                      isLoading={deletingKey === String(event.id)}
                      onClick={() => handleDelete(event)}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      Hapus
                    </Button>
                  )}
                  {isWizard && !isEnded && (
                    <Link
                      href={`/dashboard-eo/event/${event.id}/edit?step=1`}
                      className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:underline"
                    >
                      Lanjutkan draft
                      <Icon name="arrowRight" className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
