// Store tiruan untuk wizard acara baru. Berperan sebagai "server layer":
// semua perubahan/publikasi melewati fungsi di sini, bukan hanya Zod di klien.
// Data disimpan di localStorage agar draft bisa dilanjutkan setelah tab ditutup.

import {
  CATEGORIES,
  formatDateTimeId,
  makeEventSlug,
  publishSchema,
  schemaForStep,
} from "@/lib/schemas/event-wizard";
import {
  isShortMapLink,
  publishPublicEvent,
  unpublishPublicEvent,
} from "@/lib/public-event-store";
import { resolveGoogleMapsShortLink } from "@/app/dashboard-eo/event/resolve-map-action";
import {
  buildBackendEventPayload,
  buildEventSlug,
  createBackendEvent,
  getEventCategoriesFromApi,
  syncEventTicketsToBackend,
  updateBackendEvent,
  uploadEventPoster,
} from "@/features/events/api";

async function upsertRemoteEventWithSlugRetry(remoteId, payload) {
  try {
    return remoteId
      ? await updateBackendEvent(remoteId, payload)
      : await createBackendEvent(payload);
  } catch (err) {
    if (err?.status === 409 && payload?.slug) {
      const suffix = Date.now().toString(36).slice(-4);
      const retryPayload = {
        ...payload,
        slug: `${payload.slug.slice(0, 210)}-${suffix}`,
      };
      return remoteId
        ? await updateBackendEvent(remoteId, retryPayload)
        : await createBackendEvent(retryPayload);
    }
    throw err;
  }
}

async function uploadPendingPosterIfNeeded(remoteEventId, posterUrl) {
  if (
    !remoteEventId ||
    typeof posterUrl !== "string" ||
    !posterUrl.startsWith("data:")
  ) {
    return { posterUrl: null, error: null };
  }
  try {
    const uploaded = await uploadEventPoster(remoteEventId, posterUrl);
    return { posterUrl: uploaded?.poster || null, error: null };
  } catch (err) {
    return {
      posterUrl: null,
      error:
        err?.status === 404
          ? "Endpoint unggah poster belum aktif di server (deploy PR #14 terlebih dahulu)."
          : err?.message || "Poster belum berhasil diunggah ke server.",
    };
  }
}

const STORAGE_KEY = "lmi_event_wizard_v1";
const EMPTY_EVENTS = [];
const listeners = new Set();
const snapshotCache = new Map();

export function subscribeEvents(listener) {
  listeners.add(listener);
  if (typeof window === "undefined") return () => listeners.delete(listener);
  const onStorage = (event) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function emit() {
  listeners.forEach((listener) => listener());
}

function readAll() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(events) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    emit();
  } catch {
    // Kuota localStorage penuh — dipanggil balik oleh UI lewat nilai return.
  }
}

function createId() {
  return `evt-w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function emptyDraft(penyelenggaraId, title = "") {
  return {
    id: createId(),
    remoteId: null,
    penyelenggaraId,
    title,
    slug: title ? makeEventSlug(title) : "",
    categoryId: "",
    subCategoryId: "",
    format: "OFFLINE",
    posterData: "",
    posterUrl: "",
    description: "",
    benefits: [],
    terms: "",
    tags: [],
    ageLimit: "",
    startAt: "",
    endAt: "",
    timezone: "Asia/Jakarta",
    venueName: "",
    address: "",
    city: "",
    mapUrl: "",
    latitude: "",
    longitude: "",
    onlineUrl: "",
    capacity: 100,
    tickets: [
      {
        id: `tt-${createId()}`,
        name: "Reguler",
        description: "",
        benefits: [],
        includedItems: [],
        attendeeFields: [],
        price: 100000,
        quota: 100,
        sold: 0,
        paused: false,
        admits: 1,
        stageGroup: "",
        saleStart: "",
        saleEnd: "",
        maxPerOrder: 4,
        sortOrder: 0,
      },
    ],
    addons: [],
    feePayer: "PEMBELI",
    refundPolicy: "",
    buyerFields: { nama: true, email: true, phone: true, tambahan: "" },
    contactRole: "Panitia",
    contactPersonName: "",
    enableWhatsappContact: false,
    contactWhatsapp: "",
    enableEmailContact: false,
    contactEmail: "",
    publicContactConsent: false,
    contactName: "",
    faq: [],
    agreedToTerms: false,
    status: "DRAFT",
    publishedAt: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    updatedBy: "",
    changeHistory: [],
  };
}

export function createEventDraft(penyelenggaraId, title = "") {
  const draft = emptyDraft(penyelenggaraId, title);
  writeAll([draft, ...readAll()]);
  return draft;
}

/**
 * Hidrasi acara dari server (/dashboard-eo/event/api-[id]) ke store wizard lokal
 * agar EO dapat mengedit acara yang sudah terbit (ganti poster, jadwal, tiket, dll.)
 * lalu menyimpannya kembali ke server via syncPublishedEvent / publishEvent.
 */
export function hydrateRemoteEventDraft(remoteEvent, penyelenggaraId) {
  if (!remoteEvent?.remoteId) return null;
  const all = readAll();
  const targetId = remoteEvent.id || `api-${remoteEvent.remoteId}`;
  const existing = all.find(
    (item) =>
      String(item.id) === String(targetId) ||
      (item.remoteId != null && String(item.remoteId) === String(remoteEvent.remoteId))
  );

  const mappedTickets = (Array.isArray(remoteEvent.ticketTypes) ? remoteEvent.ticketTypes : [])
    .filter((t) => String(t.id || "").startsWith("kt-"))
    .map((t, index) => ({
      id: t.id || `tt-${createId()}`,
      remoteId: t.remoteId ?? null,
      name: t.name || "Reguler",
      description: "",
      benefits: [],
      includedItems: [],
      attendeeFields: [],
      price: Number(t.price || 0),
      quota: Math.max(1, Number(t.quota || 100)),
      sold: Number(t.sold || 0),
      paused: false,
      admits: 1,
      stageGroup: "",
      saleStart: t.saleStart || "",
      saleEnd: t.saleEnd || "",
      maxPerOrder: 4,
      sortOrder: index,
    }));

  const statusMap = {
    aktif: "PUBLISHED",
    draft: "DRAFT",
    batal: "CANCELLED",
  };

  if (existing) {
    const merged = {
      ...existing,
      remoteId: remoteEvent.remoteId,
      title: remoteEvent.title || existing.title,
      slug: remoteEvent.slug || existing.slug,
      posterUrl: remoteEvent.poster || existing.posterUrl || "",
      posterData: remoteEvent.poster ? "" : existing.posterData || "",
      status: statusMap[remoteEvent.status] || existing.status || "PUBLISHED",
      tickets: mappedTickets.length > 0 ? mappedTickets : existing.tickets,
    };
    writeAll(all.map((item) => (item.id === existing.id ? merged : item)));
    return merged;
  }

  const base = emptyDraft(
    penyelenggaraId || remoteEvent.penyelenggaraId,
    remoteEvent.title || ""
  );
  const termsText = Array.isArray(remoteEvent.terms)
    ? remoteEvent.terms.join("\n")
    : String(remoteEvent.terms || "");

  const hydrated = {
    ...base,
    id: targetId,
    remoteId: remoteEvent.remoteId,
    penyelenggaraId: penyelenggaraId || remoteEvent.penyelenggaraId,
    title: remoteEvent.title || "",
    slug: remoteEvent.slug || base.slug,
    categoryId: remoteEvent.categoryId || "",
    subCategoryId: remoteEvent.subCategory || "",
    format: remoteEvent.format || "OFFLINE",
    posterUrl: remoteEvent.poster || "",
    description: remoteEvent.description || "",
    benefits: Array.isArray(remoteEvent.benefits) ? remoteEvent.benefits : [],
    terms: termsText,
    tags: Array.isArray(remoteEvent.tags) ? remoteEvent.tags : [],
    ageLimit: remoteEvent.ageLimit || "",
    startAt: remoteEvent.startAt || "",
    endAt: remoteEvent.endAt || "",
    timezone: remoteEvent.timezone || "Asia/Jakarta",
    venueName: remoteEvent.venue && remoteEvent.venue !== "-" ? remoteEvent.venue : "",
    address: remoteEvent.address && remoteEvent.address !== "-" ? remoteEvent.address : "",
    city: remoteEvent.city || "",
    mapUrl: remoteEvent.mapUrl || "",
    onlineUrl: remoteEvent.onlineUrl || "",
    capacity: Math.max(1, Number(remoteEvent.capacity || remoteEvent.quota || 100)),
    tickets: mappedTickets.length > 0 ? mappedTickets : base.tickets,
    status: statusMap[remoteEvent.status] || "PUBLISHED",
    publishedAt: remoteEvent.createdAt || new Date().toISOString(),
    createdAt: remoteEvent.createdAt || base.createdAt,
    updatedAt: remoteEvent.updatedAt || base.updatedAt,
  };

  writeAll([hydrated, ...all]);
  return hydrated;
}

export function getEventDraft(id) {
  return readAll().find((event) => event.id === id) ?? null;
}

// Snapshot stabil untuk useSyncExternalStore (tidak ada hydration mismatch).
export function getEventDraftSnapshot(id) {
  const raw =
    typeof window === "undefined"
      ? null
      : window.localStorage.getItem(STORAGE_KEY);
  const key = `${id}||${raw ?? "default"}`;
  if (!snapshotCache.has(key)) {
    snapshotCache.set(
      key,
      readAll().find((event) => event.id === id) ?? null
    );
  }
  return snapshotCache.get(key);
}

export function getEventDraftServerSnapshot() {
  return null;
}

export function listEvents(penyelenggaraId) {
  if (!penyelenggaraId) return [];
  return readAll().filter((event) => event.penyelenggaraId === penyelenggaraId);
}

// Snapshot stabil untuk daftar (useSyncExternalStore).
export function listEventsSnapshot(penyelenggaraId) {
  if (!penyelenggaraId) return EMPTY_EVENTS;
  const raw =
    typeof window === "undefined"
      ? null
      : window.localStorage.getItem(STORAGE_KEY);
  const key = `${penyelenggaraId}||list||${raw ?? "default"}`;
  if (!snapshotCache.has(key)) {
    snapshotCache.set(
      key,
      readAll().filter((event) => event.penyelenggaraId === penyelenggaraId)
    );
  }
  return snapshotCache.get(key);
}

export function listEventsServerSnapshot() {
  return EMPTY_EVENTS;
}

export function patchEvent(id, patch) {
  let updated = null;
  let rejected = false;

  const next = readAll().map((event) => {
    if (event.id !== id) return event;

    // Aturan "sudah terjual" diulang di layer penyimpanan, bukan hanya di UI.
    if (Array.isArray(patch.tickets)) {
      for (const before of event.tickets || []) {
        const after = patch.tickets.find((ticket) => ticket.id === before.id);
        if (Number(before.sold || 0) > 0) {
          // Harga boleh diubah setelah ada penjualan asal sudah melewati dialog
          // konfirmasi di UI. admits tetap terkunci.
          if (!after || Number(after.admits || 1) !== Number(before.admits || 1)) {
            rejected = true;
            return event;
          }
        }
      }
      if (
        patch.tickets.some(
          (ticket) =>
            Number(ticket.quota || 0) < Number(ticket.sold || 0) ||
            Number(ticket.admits || 1) < 1 ||
            Number(ticket.admits || 1) > 50
        )
      ) {
        rejected = true;
        return event;
      }
    }

    const nowIso = new Date().toISOString();
    const actor = patch.updatedBy || event.updatedBy || "Penyelenggara";
    const history = Array.isArray(event.changeHistory) ? [...event.changeHistory] : [];

    const scheduleChanged =
      ("startAt" in patch && patch.startAt !== event.startAt) ||
      ("endAt" in patch && patch.endAt !== event.endAt) ||
      ("timezone" in patch && patch.timezone !== event.timezone);
    if (scheduleChanged && (event.startAt || event.endAt)) {
      history.unshift({ at: nowIso, label: "Jadwal acara diubah", by: actor });
    }

    const locationChanged =
      ("venueName" in patch && patch.venueName !== event.venueName) ||
      ("address" in patch && patch.address !== event.address) ||
      ("city" in patch && patch.city !== event.city) ||
      ("onlineUrl" in patch && patch.onlineUrl !== event.onlineUrl);
    if (locationChanged && (event.venueName || event.city || event.onlineUrl)) {
      history.unshift({ at: nowIso, label: "Lokasi / tautan acara diubah", by: actor });
    }

    updated = {
      ...event,
      ...patch,
      id: event.id,
      penyelenggaraId: event.penyelenggaraId,
      updatedAt: nowIso,
      changeHistory: history.slice(0, 10),
    };
    return updated;
  });

  if (rejected || !updated) return null;
  writeAll(next);
  return updated;
}

export function deleteEvent(id) {
  const existing = readAll().find((event) => event.id === id);
  writeAll(readAll().filter((event) => event.id !== id));
  if (existing) {
    unpublishPublicEvent({
      id: existing.id,
      remoteId: existing.remoteId,
      slug: existing.slug,
    });
  } else {
    unpublishPublicEvent({ id });
  }
}

export function duplicateEventForWizard(id) {
  const source = getEventDraft(id);
  if (!source) return null;

  const copy = {
    ...source,
    id: createId(),
    remoteId: null,
    title: `${source.title} (Salinan)`,
    slug: makeEventSlug(`${source.title} salinan`, readAll().map((e) => e.slug)),
    startAt: "",
    endAt: "",
    publishedAt: "",
    status: "DRAFT",
    agreedToTerms: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    tickets: source.tickets.map((ticket, index) => ({
      ...ticket,
      id: `tt-${createId()}`,
      sold: 0,
      saleStart: "",
      saleEnd: "",
      sortOrder: index,
    })),
    addons: Array.isArray(source.addons)
      ? source.addons.map((addon) => ({
          ...addon,
          id: `addon-${createId()}`,
          sold: 0,
        }))
      : [],
  };
  writeAll([copy, ...readAll()]);
  return copy;
}

// Validasi per langkah dipanggil sebelum lanjut; draft tetap boleh invalid.
export function validateStep(event, step) {
  const schema = schemaForStep(step);
  if (!schema || !event) return [];
  const result = schema.safeParse(event);
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    field: issue.path.join(".") || "form",
    message: issue.message,
  }));
}

export function isOrganizerApproved(user, profile) {
  if (!user) return false;
  if (user.organizer?.status) {
    return user.organizer.status === "approved";
  }

  const userStatus = String(user.status || "").toUpperCase();
  if (userStatus === "NONAKTIF") return false;

  const profileVerif = String(profile?.verificationStatus || "").toUpperCase();
  if (
    profileVerif === "DITANGGUHKAN" ||
    profileVerif === "DITOLAK" ||
    profileVerif === "NONAKTIF"
  ) {
    return false;
  }
  if (profileVerif === "TERVERIFIKASI") return true;

  // Akun EO dari backend (ADMIN_EVENT / role organizer) hanya dibuat setelah
  // pengajuan pendaftaran EO disetujui Super Admin.
  const isEoRole =
    String(user.peran || "").toUpperCase() === "ADMIN_EVENT" ||
    (Array.isArray(user.roles) && user.roles.includes("organizer"));
  return Boolean(isEoRole);
}

export function isBankAccountVerified(profile) {
  return (
    profile?.bankVerification === "Terverifikasi" ||
    (!profile?.bankVerification &&
      (profile?.documents || []).some((doc) => doc.status === "Terverifikasi"))
  );
}

function publishBlockers(event, user, profile) {
  const blockers = [];
  if (!event) return ["Acara tidak ditemukan."];
  if (event.penyelenggaraId !== user?.penyelenggaraId) {
    blockers.push("Anda bukan pemilik acara ini.");
  }
  if (!isOrganizerApproved(user, profile)) {
    blockers.push("Status akun EO belum disetujui.");
  }
  if (!isBankAccountVerified(profile)) {
    blockers.push("Rekening pencairan belum terverifikasi.");
  }
  const limit = profile?.maxActiveEvents;
  if (Number.isFinite(limit)) {
    const active = listEvents(user?.penyelenggaraId).filter((item) =>
      ["PUBLISHED", "PENDING_REVIEW"].includes(item.status)
    ).length;
    if (active >= limit) {
      blockers.push(`Batas ${limit} acara aktif sudah tercapai.`);
    }
  }
  return blockers;
}

export function canPublish(event, user, profile) {
  return publishBlockers(event, user, profile);
}

// Validasi penuh "server": Zod + aturan bisnis + kepemilikan.
export async function publishEvent(id, { user, profile }) {
  const event = getEventDraft(id);
  const blockers = publishBlockers(event, user, profile);
  if (blockers.length) {
    return { ok: false, blockers, errors: [], message: blockers.join(" ") };
  }

  const result = publishSchema.safeParse(event);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || "form",
      message: issue.message,
    }));
    return {
      ok: false,
      blockers: [],
      errors,
      message: "Lengkapi kolom wajib publikasi terlebih dahulu.",
    };
  }

  const status = profile?.moderationEnabled ? "PENDING_REVIEW" : "PUBLISHED";
  const publishedAt = status === "PUBLISHED" ? new Date().toISOString() : "";
  let updated = patchEvent(id, { status, publishedAt });

  // Urai short link Google Maps (mis. dari HP) lewat Server Action sebelum publish
  // supaya koordinat titik lokasi tersimpan persis.
  if (
    updated?.mapUrl &&
    isShortMapLink(updated.mapUrl) &&
    (!updated.latitude || !updated.longitude)
  ) {
    try {
      const resolved = await resolveGoogleMapsShortLink(updated.mapUrl);
      if (resolved?.ok && Number.isFinite(resolved.lat) && Number.isFinite(resolved.lng)) {
        updated =
          patchEvent(id, {
            mapUrl:
              resolved.url && resolved.url.length <= 255
                ? resolved.url
                : `https://www.google.com/maps?q=${resolved.lat},${resolved.lng}`,
            latitude: String(resolved.lat),
            longitude: String(resolved.lng),
          }) || updated;
      }
    } catch {
      // Abaikan bila gagal; fallback alamat/kota tetap dipakai.
    }
  }

  let posterWarning = null;

  if (status === "PUBLISHED" && updated) {
    // Sinkronkan ke backend API riil (POST /api/events atau PUT /api/events/[id]) + kategori tiket.
    try {
      const categories = await getEventCategoriesFromApi();
      const payload = buildBackendEventPayload(updated, {
        status: "PUBLISH",
        categories,
      });
      const remoteEvent = await upsertRemoteEventWithSlugRetry(
        updated.remoteId,
        payload
      );

      if (remoteEvent?.id) {
        const pendingPosterSource = updated.posterData || updated.posterUrl;
        const [posterResult, ticketSync] = await Promise.all([
          uploadPendingPosterIfNeeded(remoteEvent.id, pendingPosterSource),
          syncEventTicketsToBackend(remoteEvent.id, updated.tickets),
        ]);
        if (posterResult?.error) posterWarning = posterResult.error;
        const syncedTickets = (updated.tickets || []).map((t) => {
          const match = ticketSync.find((r) => r.localId === t.id);
          return match ? { ...t, remoteId: match.remoteId } : t;
        });
        const canonicalSlug = buildEventSlug(remoteEvent);
        updated =
          patchEvent(id, {
            remoteId: remoteEvent.id,
            slug: canonicalSlug || updated.slug,
            ...(posterResult?.posterUrl
              ? { posterUrl: posterResult.posterUrl, posterData: "" }
              : {}),
            tickets: syncedTickets,
          }) || updated;
      }
    } catch (err) {
      // Kembalikan error server agar EO tahu bila backend menolak publikasi.
      patchEvent(id, { status: "DRAFT", publishedAt: "" });
      return {
        ok: false,
        blockers: [],
        errors: [
          {
            field: "form",
            message: err?.message || "Gagal mempublikasikan acara ke server.",
          },
        ],
        message: err?.message || "Gagal mempublikasikan acara ke server.",
      };
    }

    // Tetap cerminkan ke store lokal sebagai fallback pratinjau cepat.
    publishPublicEvent(updated, profile);
  }
  return { ok: true, status, event: updated, posterWarning };
}

// Menyimpan perubahan pada acara yang sudah publish: draft, backend API, dan store publik
// ikut diperbarui tanpa mengubah status/publishedAt.
export async function syncPublishedEvent(id, profile) {
  const event = getEventDraft(id);
  if (!event || event.status !== "PUBLISHED") return null;

  let current = event;
  let posterWarning = null;
  if (current.remoteId) {
    try {
      const categories = await getEventCategoriesFromApi();
      const payload = buildBackendEventPayload(current, {
        status: "PUBLISH",
        categories,
      });
      const updatedRemote = await upsertRemoteEventWithSlugRetry(
        current.remoteId,
        payload
      );
      if (updatedRemote?.id) {
        const pendingPosterSource = current.posterData || current.posterUrl;
        const [posterResult, ticketSync] = await Promise.all([
          uploadPendingPosterIfNeeded(updatedRemote.id, pendingPosterSource),
          syncEventTicketsToBackend(updatedRemote.id, current.tickets),
        ]);
        if (posterResult?.error) posterWarning = posterResult.error;
        const syncedTickets = (current.tickets || []).map((t) => {
          const match = ticketSync.find((r) => r.localId === t.id);
          return match ? { ...t, remoteId: match.remoteId } : t;
        });
        current =
          patchEvent(id, {
            slug: buildEventSlug(updatedRemote) || current.slug,
            ...(posterResult?.posterUrl
              ? { posterUrl: posterResult.posterUrl, posterData: "" }
              : {}),
            tickets: syncedTickets,
          }) || current;
      }
    } catch {
      return null;
    }
  }

  publishPublicEvent(current, profile);
  return { ...current, posterWarning };
}

const WORKSPACE_STATUS = {
  DRAFT: "draft",
  PENDING_REVIEW: "menunggu",
  PUBLISHED: "aktif",
  PAUSED: "jeda",
  ENDED: "selesai",
  CANCELLED: "batal",
};

// Draft wizard -> bentuk yang dipakai panel workspace EO.
export function toWorkspaceEvent(record) {
  if (!record) return null;
  const tickets = record.tickets || [];
  const sold = tickets.reduce((sum, ticket) => sum + Number(ticket.sold || 0), 0);
  const quota = tickets.reduce((sum, ticket) => sum + Number(ticket.quota || 0), 0);
  const prices = tickets.map((ticket) => Number(ticket.price || 0));

  return {
    id: record.id,
    penyelenggaraId: record.penyelenggaraId,
    title: record.title,
    slug: record.slug,
    category:
      CATEGORIES.find((item) => item.id === record.categoryId)?.label || "Acara",
    subCategory: record.subCategoryId || "",
    format: record.format || "OFFLINE",
    date: record.startAt ? formatDateTimeId(record.startAt, record.timezone) : "-",
    startAt: record.startAt || "",
    endAt: record.endAt || "",
    timezone: record.timezone || "Asia/Jakarta",
    city: record.city,
    venue: record.venueName,
    address: record.address,
    mapUrl: record.mapUrl || "",
    onlineUrl: record.onlineUrl || "",
    capacity: record.capacity,
    ageLimit: record.ageLimit || "",
    tags: Array.isArray(record.tags) ? record.tags : [],
    price: prices.length ? Math.min(...prices) : 0,
    sold,
    quota,
    status: WORKSPACE_STATUS[record.status] || "draft",
    balance: 0,
    hasPoster: Boolean(record.posterData || record.posterUrl),
    poster: record.posterData || record.posterUrl || "/images/lmi-logo.png",
    description: record.description || "",
    terms: String(record.terms || "")
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean),
    refundPolicy: record.refundPolicy || "",
    contactRole: record.contactRole || "Panitia",
    contactPersonName: record.contactPersonName || "",
    enableWhatsappContact: Boolean(record.enableWhatsappContact),
    contactWhatsapp: record.contactWhatsapp || "",
    enableEmailContact: Boolean(record.enableEmailContact),
    contactName: record.contactPersonName || record.contactName || "",
    contactEmail: record.contactEmail || "",
    publicContactConsent: Boolean(record.publicContactConsent),
    faq: Array.isArray(record.faq) ? record.faq : [],
    publishedAt: record.publishedAt || "",
    createdAt: record.createdAt || "",
    updatedAt: record.updatedAt || "",
    updatedBy: record.updatedBy || "",
    changeHistory: Array.isArray(record.changeHistory) ? record.changeHistory : [],
    saleStart: tickets[0]?.saleStart || "-",
    saleEnd: tickets[0]?.saleEnd || "-",
    dailySales: [],
    ticketTypes: tickets.map((ticket) => ({
      id: ticket.id,
      name: ticket.name,
      description: ticket.description || "",
      benefits: Array.isArray(ticket.benefits) ? ticket.benefits : [],
      includedItems: Array.isArray(ticket.includedItems) ? ticket.includedItems : [],
      attendeeFields: Array.isArray(ticket.attendeeFields) ? ticket.attendeeFields : [],
      price: Number(ticket.price || 0),
      quota: Number(ticket.quota || 0),
      sold: Number(ticket.sold || 0),
      paused: Boolean(ticket.paused),
      saleStart: ticket.saleStart,
      saleEnd: ticket.saleEnd,
      admits: Number(ticket.admits || 1),
    })),
    addons: Array.isArray(record.addons)
      ? record.addons.map((addon) => ({
          id: addon.id,
          name: addon.name || "",
          description: addon.description || "",
          price: Number(addon.price || 0),
          quota: Number(addon.quota || 0),
          sold: Number(addon.sold || 0),
          maxPerOrder: Number(addon.maxPerOrder || 3),
          active: addon.active !== false,
          pickupMode: addon.pickupMode === "DELIVERY" ? "DELIVERY" : "VENUE",
          variantLabel: addon.variantLabel || "",
          variants: Array.isArray(addon.variants) ? addon.variants : [],
        }))
      : [],
  };
}

// Response publik: tidak pernah menyertakan tautan acara online / data pembeli.
export function toPublicEvent(event) {
  if (!event) return null;
  return {
    id: event.id,
    penyelenggaraId: event.penyelenggaraId,
    title: event.title,
    slug: event.slug,
    categoryId: event.categoryId,
    subCategoryId: event.subCategoryId,
    format: event.format,
    posterUrl: event.posterUrl || event.posterData || "",
    description: event.description,
    terms: event.terms,
    startAt: event.startAt,
    endAt: event.endAt,
    timezone: event.timezone,
    venueName: event.venueName,
    address: event.address,
    city: event.city,
    mapUrl: event.mapUrl,
    capacity: event.capacity,
    tickets: (event.tickets || []).map((ticket) => ({
      id: ticket.id,
      name: ticket.name,
      description: ticket.description,
      benefits: Array.isArray(ticket.benefits) ? ticket.benefits : [],
      includedItems: Array.isArray(ticket.includedItems) ? ticket.includedItems : [],
      price: ticket.price,
      quota: ticket.quota,
      sold: ticket.sold,
      admits: Number(ticket.admits || 1),
      saleStart: ticket.saleStart,
      saleEnd: ticket.saleEnd,
    })),
    addons: (event.addons || [])
      .filter((addon) => addon.active !== false)
      .map((addon) => ({
        id: addon.id,
        name: addon.name,
        description: addon.description || "",
        price: Number(addon.price || 0),
        quota: Number(addon.quota || 0),
        sold: Number(addon.sold || 0),
        maxPerOrder: Number(addon.maxPerOrder || 3),
        pickupMode: addon.pickupMode === "DELIVERY" ? "DELIVERY" : "VENUE",
        variantLabel: addon.variantLabel || "",
        variants: Array.isArray(addon.variants) ? addon.variants : [],
      })),
    status: event.status,
    publishedAt: event.publishedAt,
  };
}
