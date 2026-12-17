import { EVENT_CATEGORY_COLORS } from "../../constants/event-categories.js";
import { authFetch } from "../../lib/authClient.js";

const MONTH_SHORT_ID = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGU",
  "SEP",
  "OKT",
  "NOV",
  "DES",
];

function slugifyText(value = "") {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

export function buildEventSlug(apiEvent) {
  if (!apiEvent) return "";
  if (apiEvent.slug) return String(apiEvent.slug).trim().toLowerCase();
  const base = slugifyText(apiEvent.nama || "event");
  return apiEvent.id != null ? `${base || "event"}-${apiEvent.id}` : base;
}

export function extractEventIdFromSlug(slug = "") {
  const raw = decodeURIComponent(String(slug || "")).trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return Number(raw);
  const match = raw.match(/-(\d+)$/);
  return match ? Number(match[1]) : null;
}

function formatWibDateParts(iso) {
  if (!iso) {
    return { day: "", month: "", year: "", hour: "", minute: "" };
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { day: "", month: "", year: "", hour: "", minute: "" };
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const pick = (type) => parts.find((p) => p.type === type)?.value || "";
  const monthIdx = Math.max(0, Math.min(11, Number(pick("month")) - 1));
  return {
    day: pick("day"),
    month: MONTH_SHORT_ID[monthIdx] || "",
    year: pick("year"),
    hour: pick("hour"),
    minute: pick("minute"),
  };
}

function normalizeTextList(value = "") {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item || "").trim())
      .filter(Boolean);
  }
  return String(value || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function normalizeTermsList(value = "") {
  return normalizeTextList(value)
    .filter(
      (line) =>
        !/^syarat\s*(?:&|dan)\s*ketentuan(?:\s+umum(?:\s+lmi\s+event)?)?:?$/i.test(
          line
        )
    )
    .map((line) => line.replace(/^\s*(?:\d+[.)]\s+|[-•*]\s+)/, "").trim())
    .filter(Boolean);
}

function mapTicketCategory(kt) {
  const harga = Number(kt.harga || 0);
  const kuota = kt.kuota != null ? Number(kt.kuota) : null;
  const terjual = Number(kt.terjual || 0);
  return {
    id: `kt-${kt.id}`,
    kategoriTiketId: kt.id,
    name: kt.nama || "Tiket Reguler",
    price: Number.isFinite(harga) ? harga : 0,
    originalPrice: null,
    ticketCount: 1,
    quota: kuota != null ? Math.max(0, kuota - terjual) : null,
    totalQuota: kuota,
    sold: terjual,
    badge: "",
    desc: kt.deskripsi || "",
    perks: [],
    includedItems: [],
    attendeeFields: [],
    saleStart: kt.mulaiJual || null,
    saleEnd: kt.selesaiJual || null,
  };
}

function mapBundlePackage(pb) {
  const harga = Number(pb.harga || 0);
  const kuota = pb.kuota != null ? Number(pb.kuota) : null;
  const terjual = Number(pb.terjual || 0);
  const isiPaket = Math.max(1, Number(pb.jumlahTiket || pb.isiPaket || 2));
  return {
    id: `pb-${pb.id}`,
    paketBundlingId: pb.id,
    name: pb.nama || "Paket Bundling",
    price: Number.isFinite(harga) ? harga : 0,
    originalPrice: null,
    ticketCount: isiPaket,
    quota: kuota != null ? Math.max(0, kuota - terjual) : null,
    totalQuota: kuota,
    sold: terjual,
    badge: "Bundling",
    desc: pb.deskripsi || `Paket hemat berisi ${isiPaket} tiket.`,
    perks: [],
    includedItems: [],
    attendeeFields: [],
  };
}

export function mapApiEventToLandingEvent(
  apiEvent,
  { organizer = null, ticketCategories = [], bundles = [] } = {}
) {
  if (!apiEvent || typeof apiEvent !== "object") return null;

  const start = formatWibDateParts(apiEvent.mulaiPada);
  const end = formatWibDateParts(apiEvent.selesaiPada);
  const timeText =
    start.hour && end.hour
      ? `${start.hour}.${start.minute} - ${end.hour}.${end.minute} WIB`
      : start.hour
        ? `${start.hour}.${start.minute} WIB`
        : "Waktu menyusul";

  const categoryKey = apiEvent.kategoriEvent?.id || apiEvent.kategoriEventId || "lainnya";
  const categoryLabel = apiEvent.kategoriEvent?.label || "Acara";
  const subLabel = apiEvent.subKategoriEvent?.label || "";

  const ticketTypes = [
    ...(Array.isArray(ticketCategories) ? ticketCategories.map(mapTicketCategory) : []),
    ...(Array.isArray(bundles) ? bundles.map(mapBundlePackage) : []),
  ];

  const prices = ticketTypes
    .map((t) => Number(t.price))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const minPrice = prices.length ? Math.min(...prices) : 0;

  const orgName = organizer?.nama || "Penyelenggara LMI Event";
  const city = String(apiEvent.kota || "").trim() || "Indonesia";
  const venue = String(apiEvent.lokasi || "").trim() || city;
  const isOnline = /online|daring|zoom|webinar/i.test(venue) && !apiEvent.kota;

  const descriptionLines = normalizeTextList(apiEvent.deskripsi);
  const termsLines = normalizeTermsList(apiEvent.syaratKetentuan);
  const benefitLines = normalizeTextList(apiEvent.benefit);

  return {
    id: apiEvent.id,
    penyelenggaraId: apiEvent.penyelenggaraId ?? organizer?.id ?? null,
    slug: buildEventSlug(apiEvent),
    title: apiEvent.nama || "Acara LMI Event",
    category: categoryLabel,
    categoryKey,
    subCategory: subLabel,
    tags: [categoryLabel, subLabel].filter(Boolean),
    categoryColor:
      EVENT_CATEGORY_COLORS[categoryKey] ||
      "bg-brand-50 text-brand-700 border-brand-200",
    badge: subLabel || categoryLabel,
    image: String(apiEvent.poster || "").trim(),
    alt: apiEvent.nama || "Poster acara",
    publishedAt: apiEvent.dibuatPada || apiEvent.mulaiPada || null,
    startAt: apiEvent.mulaiPada || null,
    endAt: apiEvent.selesaiPada || null,
    format: isOnline ? "ONLINE" : "OFFLINE",
    day: start.day || "-",
    month: start.month || "",
    year: start.year || "",
    city,
    venue,
    address: venue,
    mapsUrl: apiEvent.googleMapsLink || "",
    location: null,
    time: timeText,
    price: minPrice,
    priceLabel: minPrice.toLocaleString("id-ID"),
    ticketTypes,
    addons: [],
    spotsLeft: ticketTypes.reduce(
      (sum, t) => sum + (t.quota != null ? Number(t.quota) : 0),
      0
    ),
    attendeesCount: "0",
    host: orgName,
    organizer: {
      id: organizer?.id ?? apiEvent.penyelenggaraId ?? null,
      name: orgName,
      logo: String(organizer?.logo || "").trim(),
      tagline: organizer?.deskripsi || "Penyelenggara mitra LMI Event.",
      socials: organizer?.website
        ? [{ name: "Website", icon: "globe", href: organizer.website }]
        : [],
    },
    description: descriptionLines.length
      ? descriptionLines
      : ["Informasi detail acara akan segera diperbarui oleh penyelenggara."],
    highlights: benefitLines,
    terms: termsLines,
    status: apiEvent.status || "PUBLISH",
    visibilitas: apiEvent.visibilitas || "PUBLIK",
  };
}

const PUBLIC_EVENTS_CACHE_TTL_MS = 15_000;
let publicEventsCache = { at: 0, items: null };
let publicEventsInFlight = null;

export function invalidatePublicEventsCache() {
  publicEventsCache = { at: 0, items: null };
}

async function fetchJsonOmit(url) {
  const res = await fetch(url, {
    credentials: "omit",
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

/**
 * Ambil seluruh event PUBLISH + PUBLIK dari GET /api/events beserta info
 * penyelenggara & harga tiket minimum.
 */
export async function getPublicEvents({ force = false } = {}) {
  const now = Date.now();
  if (
    !force &&
    publicEventsCache.items &&
    now - publicEventsCache.at < PUBLIC_EVENTS_CACHE_TTL_MS
  ) {
    return publicEventsCache.items;
  }
  if (!force && publicEventsInFlight) {
    return publicEventsInFlight;
  }

  publicEventsInFlight = (async () => {
    try {
      const [eventsJson, organizersJson, ticketsJson] = await Promise.all([
        fetchJsonOmit("/api/events"),
        fetchJsonOmit("/api/penyelenggara?limit=100"),
        fetchJsonOmit("/api/kategori-tiket"),
      ]);

      const rawEvents = Array.isArray(eventsJson)
        ? eventsJson
        : Array.isArray(eventsJson?.data)
          ? eventsJson.data
          : [];

      const publicEvents = rawEvents.filter(
        (ev) =>
          String(ev?.status || "").toUpperCase() === "PUBLISH" &&
          String(ev?.visibilitas || "PUBLIK").toUpperCase() === "PUBLIK"
      );

      const organizersList = Array.isArray(organizersJson?.data)
        ? organizersJson.data
        : Array.isArray(organizersJson)
          ? organizersJson
          : [];
      const organizerById = new Map(
        organizersList.map((org) => [Number(org.id), org])
      );

      const ticketsList = Array.isArray(ticketsJson)
        ? ticketsJson
        : Array.isArray(ticketsJson?.data)
          ? ticketsJson.data
          : [];
      const ticketsByEventId = new Map();
      for (const kt of ticketsList) {
        const eid = Number(kt?.eventId);
        if (!Number.isInteger(eid)) continue;
        const arr = ticketsByEventId.get(eid) || [];
        arr.push(kt);
        ticketsByEventId.set(eid, arr);
      }

      const mapped = publicEvents
        .map((ev) =>
          mapApiEventToLandingEvent(ev, {
            organizer: organizerById.get(Number(ev.penyelenggaraId)) || null,
            ticketCategories: ticketsByEventId.get(Number(ev.id)) || [],
          })
        )
        .filter(Boolean);

      publicEventsCache = { at: Date.now(), items: mapped };
      return mapped;
    } catch {
      return publicEventsCache.items || [];
    } finally {
      publicEventsInFlight = null;
    }
  })();

  return publicEventsInFlight;
}

/**
 * Ambil detail 1 event publik beserta kategori tiket & paket bundling dari API riil.
 */
export async function getPublicEventBySlug(slug) {
  const eventId = extractEventIdFromSlug(slug);
  let targetEvent = null;

  if (eventId) {
    targetEvent = await fetchJsonOmit(`/api/events/${encodeURIComponent(eventId)}`);
    if (targetEvent?.error) targetEvent = null;
  }

  if (!targetEvent) {
    const list = await getPublicEvents();
    const matched = list.find((item) => item.slug === slug);
    if (!matched) return null;
    targetEvent = await fetchJsonOmit(`/api/events/${encodeURIComponent(matched.id)}`);
    if (!targetEvent || targetEvent.error) return matched;
  }

  const [organizer, ticketsJson, bundlesJson] = await Promise.all([
    targetEvent.penyelenggaraId
      ? fetchJsonOmit(
          `/api/penyelenggara/${encodeURIComponent(targetEvent.penyelenggaraId)}`
        )
      : Promise.resolve(null),
    fetchJsonOmit(
      `/api/kategori-tiket?eventId=${encodeURIComponent(targetEvent.id)}`
    ),
    fetchJsonOmit(
      `/api/paket-bundling?eventId=${encodeURIComponent(targetEvent.id)}`
    ),
  ]);

  const ticketCategories = Array.isArray(ticketsJson)
    ? ticketsJson
    : Array.isArray(ticketsJson?.data)
      ? ticketsJson.data
      : [];
  const bundles = Array.isArray(bundlesJson)
    ? bundlesJson
    : Array.isArray(bundlesJson?.data)
      ? bundlesJson.data
      : [];

  return mapApiEventToLandingEvent(targetEvent, {
    organizer: organizer && !organizer.error ? organizer : null,
    ticketCategories,
    bundles,
  });
}

/* ---------------- EO Event Management API (PR #13) ---------------- */

let categoriesCache = null;

export async function getEventCategoriesFromApi() {
  if (Array.isArray(categoriesCache)) return categoriesCache;
  try {
    const res = await fetch("/api/kategori-event", {
      credentials: "omit",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = await res.json().catch(() => []);
    const list = Array.isArray(json) ? json : [];
    categoriesCache = list;
    return list;
  } catch {
    return [];
  }
}

/**
 * Ubah draft wizard EO menjadi payload valid untuk POST /api/events dan PUT /api/events/[id].
 * Mematuhi PR #13: `benefit` (String[] maks 20x200) & `syaratKetentuan` (String[] maks 30x500).
 */
export function buildBackendEventPayload(
  draft,
  { status = "PUBLISH", categories = [] } = {}
) {
  const safePoster =
    typeof draft?.posterUrl === "string" &&
    draft.posterUrl.trim() &&
    !draft.posterUrl.startsWith("data:") &&
    draft.posterUrl.trim().length <= 255
      ? draft.posterUrl.trim()
      : null;

  const lokasiRaw =
    draft?.format === "ONLINE"
      ? String(draft?.onlineUrl || "Online").trim()
      : [draft?.venueName, draft?.address]
          .map((v) => String(v || "").trim())
          .filter(Boolean)
          .join(", ");
  const lokasi = lokasiRaw ? lokasiRaw.slice(0, 200) : null;

  const mapUrlRaw = String(draft?.mapUrl || "").trim();
  const googleMapsLink =
    mapUrlRaw && mapUrlRaw.length <= 255 ? mapUrlRaw : null;

  const syaratKetentuan = normalizeTermsList(draft?.terms)
    .slice(0, 30)
    .map((line) => line.slice(0, 500));

  const explicitBenefits = normalizeTextList(draft?.benefits);
  const ticketBenefits = Array.from(
    new Set(
      (Array.isArray(draft?.tickets) ? draft.tickets : [])
        .flatMap((t) => (Array.isArray(t?.benefits) ? t.benefits : []))
        .map((item) => String(item || "").trim())
        .filter(Boolean)
    )
  );
  const benefit = (explicitBenefits.length > 0 ? explicitBenefits : ticketBenefits)
    .slice(0, 20)
    .map((item) => item.slice(0, 200));

  const payload = {
    nama: String(draft?.title || "").trim().slice(0, 200),
    poster: safePoster,
    lokasi,
    googleMapsLink,
    kota: String(draft?.city || "").trim().slice(0, 100) || null,
    deskripsi: String(draft?.description || "").trim() || null,
    syaratKetentuan,
    benefit,
    mulaiPada: draft?.startAt ? new Date(draft.startAt).toISOString() : undefined,
    selesaiPada: draft?.endAt ? new Date(draft.endAt).toISOString() : null,
    visibilitas: "PUBLIK",
    status,
  };

  if (draft?.categoryId && Array.isArray(categories) && categories.length > 0) {
    const matchedCat = categories.find((c) => c.id === draft.categoryId);
    if (matchedCat) {
      payload.kategoriEventId = matchedCat.id;
      if (draft?.subCategoryId && Array.isArray(matchedCat.subKategori)) {
        const matchedSub = matchedCat.subKategori.find(
          (s) =>
            String(s.id) === String(draft.subCategoryId) ||
            String(s.label || "").toLowerCase() ===
              String(draft.subCategoryId).toLowerCase()
        );
        if (matchedSub) {
          payload.subKategoriEventId = matchedSub.id;
        }
      }
    }
  }

  return payload;
}

/**
 * Ambil seluruh event milik EO yang sedang login dari GET /api/events/me.
 */
export async function getMyEvents({ includeDeleted = false } = {}) {
  const res = await authFetch("/api/events/me", { cache: "no-store" });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error || "Gagal memuat daftar acara Anda dari server.");
  }
  const items = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];
  return includeDeleted
    ? items
    : items.filter((item) => item?.status !== "DIHAPUS");
}

/**
 * Buat event baru di backend via POST /api/events.
 */
export async function createBackendEvent(payload) {
  const res = await authFetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal membuat acara di server.");
  }
  invalidatePublicEventsCache();
  return json;
}

/**
 * Perbarui event di backend via PUT /api/events/[id].
 */
export async function updateBackendEvent(id, payload) {
  const res = await authFetch(`/api/events/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal memperbarui acara di server.");
  }
  invalidatePublicEventsCache();
  return json;
}

/**
 * Soft-delete event milik EO via DELETE /api/events/[id] (status -> DIHAPUS).
 */
export async function deleteBackendEvent(id) {
  const res = await authFetch(`/api/events/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal menghapus acara di server.");
  }
  invalidatePublicEventsCache();
  return json;
}

/**
 * Sinkronkan daftar kategori tiket wizard ke POST /api/kategori-tiket atau PUT /api/kategori-tiket/[id].
 */
export async function syncEventTicketsToBackend(eventId, tickets = []) {
  const numericEventId = Number(eventId);
  if (!Number.isInteger(numericEventId) || numericEventId <= 0) return [];
  const validTickets = (Array.isArray(tickets) ? tickets : []).filter(
    (t) => t && String(t.name || "").trim() && Number(t.quota) > 0
  );
  if (validTickets.length === 0) return [];

  let existing = [];
  try {
    const existingRes = await authFetch(
      `/api/kategori-tiket?eventId=${encodeURIComponent(numericEventId)}`,
      { cache: "no-store" }
    );
    if (existingRes.ok) {
      const json = await existingRes.json().catch(() => []);
      existing = Array.isArray(json) ? json : [];
    }
  } catch {
    existing = [];
  }

  const results = [];
  for (const ticket of validTickets) {
    const nama = String(ticket.name || "").trim();
    const harga = Math.max(0, Number(ticket.price || 0));
    const kuota = Math.max(1, Math.floor(Number(ticket.quota || 1)));
    const penjualanMulai = ticket.saleStart
      ? new Date(ticket.saleStart).toISOString()
      : null;
    const penjualanSelesai = ticket.saleEnd
      ? new Date(ticket.saleEnd).toISOString()
      : null;

    const matched =
      (ticket.remoteId &&
        existing.find((item) => Number(item.id) === Number(ticket.remoteId))) ||
      existing.find(
        (item) => String(item.nama || "").trim().toLowerCase() === nama.toLowerCase()
      );

    try {
      if (matched) {
        const res = await authFetch(
          `/api/kategori-tiket/${encodeURIComponent(matched.id)}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              nama,
              harga,
              kuota,
              penjualanMulai,
              penjualanSelesai,
            }),
          }
        );
        if (res.ok) {
          const updated = await res.json().catch(() => matched);
          results.push({ localId: ticket.id, remoteId: updated.id });
        }
      } else {
        const res = await authFetch("/api/kategori-tiket", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId: numericEventId,
            nama,
            harga,
            kuota,
            penjualanMulai,
            penjualanSelesai,
          }),
        });
        if (res.ok) {
          const created = await res.json().catch(() => null);
          if (created?.id) {
            results.push({ localId: ticket.id, remoteId: created.id });
          }
        }
      }
    } catch {
      // Lanjut tiket berikutnya agar satu gagal tidak menggagalkan seluruh sinkronisasi.
    }
  }

  invalidatePublicEventsCache();
  return results;
}
