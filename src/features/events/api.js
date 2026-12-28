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

const MONTH_LONG_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTH_SHORT_TO_LONG = Object.fromEntries(
  MONTH_SHORT_ID.map((short, idx) => [short, MONTH_LONG_ID[idx]])
);

function getDatePartsInTz(iso, timeZone = "Asia/Jakarta") {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    day: "2-digit",
    month: "numeric",
    year: "numeric",
  }).formatToParts(date);
  const pick = (type) => parts.find((p) => p.type === type)?.value || "";
  const monthIdx = Math.max(0, Math.min(11, Number(pick("month")) - 1));
  return {
    day: pick("day"),
    monthIdx,
    monthShort: MONTH_SHORT_ID[monthIdx] || "",
    monthLong: MONTH_LONG_ID[monthIdx] || "",
    year: pick("year"),
  };
}

/**
 * Format tanggal tunggal atau rentang multi-hari secara ringkas:
 * - 1 hari: "01 Januari 2027" (short: "01 JAN 2027")
 * - Multi-hari bulan sama: "12 - 13 Nov 2026" (long: "12 - 13 November 2026")
 * - Multi-hari beda bulan: "30 Nov - 02 Des 2026"
 * - Multi-hari beda tahun: "31 Des 2026 - 02 Jan 2027"
 */
export function formatEventDateRange(event, { short = false } = {}) {
  if (!event) return "-";
  const tz = event.timezone || "Asia/Jakarta";
  const start = getDatePartsInTz(event.startAt, tz);
  const end = getDatePartsInTz(event.endAt, tz);

  if (!start) {
    const fallbackMonth = short
      ? event.month
      : MONTH_SHORT_TO_LONG[String(event.month || "").toUpperCase()] || event.month;
    return [event.day, fallbackMonth, event.year].filter(Boolean).join(" ") || "-";
  }

  const m = (parts) =>
    short
      ? parts.monthShort
      : end && (parts.monthIdx !== end.monthIdx || parts.year !== end.year)
        ? parts.monthLong.slice(0, 3)
        : parts.monthLong;

  const isSameDay =
    !end ||
    (start.year === end.year &&
      start.monthIdx === end.monthIdx &&
      start.day === end.day);

  if (isSameDay) {
    return `${start.day} ${short ? start.monthShort : start.monthLong} ${start.year}`;
  }

  if (start.year === end.year && start.monthIdx === end.monthIdx) {
    return `${start.day} - ${end.day} ${short ? start.monthShort : start.monthLong} ${start.year}`;
  }

  if (start.year === end.year) {
    return `${start.day} ${m(start)} - ${end.day} ${short ? end.monthShort : end.monthLong.slice(0, 3)} ${end.year}`;
  }

  return `${start.day} ${m(start)} ${start.year} - ${end.day} ${short ? end.monthShort : end.monthLong.slice(0, 3)} ${end.year}`;
}

function slugifyText(value = "") {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

export function isEventEnded(event, nowMs) {
  if (!event) return false;
  const statusUpper = String(event.status || "").toUpperCase();
  if (statusUpper === "ENDED" || statusUpper === "SELESAI") return true;

  // Saat SSR/prerender (nowMs === 0 atau null), jangan panggil Date.now()
  // agar tidak memicu error blocking-prerender-current-time-client Next.js 16.
  if (nowMs === 0 || nowMs === null) return false;
  const referenceMs = typeof nowMs === "number" ? nowMs : Date.now();
  if (!Number.isFinite(referenceMs) || referenceMs <= 0) return false;

  const endRaw = event.endAt || event.selesaiPada;
  if (endRaw) {
    const endTime = new Date(endRaw).getTime();
    if (Number.isFinite(endTime)) return endTime < referenceMs;
  }

  const startRaw = event.startAt || event.mulaiPada;
  if (startRaw) {
    const startTime = new Date(startRaw).getTime();
    if (Number.isFinite(startTime)) return startTime + 86_400_000 < referenceMs;
  }

  return false;
}

export function sortActiveEventsFirst(events = [], nowMs) {
  if (!Array.isArray(events) || events.length <= 1) return Array.isArray(events) ? events : [];
  const active = [];
  const ended = [];
  for (const ev of events) {
    if (isEventEnded(ev, nowMs)) ended.push(ev);
    else active.push(ev);
  }
  return [...active, ...ended];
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

function getTimezoneShort(timezone = "Asia/Jakarta") {
  if (timezone === "Asia/Makassar") return "WITA";
  if (timezone === "Asia/Jayapura") return "WIT";
  if (timezone === "UTC") return "UTC";
  return "WIB";
}

function formatDatePartsInTz(iso, timeZone = "Asia/Jakarta") {
  if (!iso) {
    return { day: "", month: "", year: "", hour: "", minute: "" };
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { day: "", month: "", year: "", hour: "", minute: "" };
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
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

function parseGoogleMapsCoords(rawUrl = "") {
  const raw = String(rawUrl || "").trim();
  if (!raw) return null;
  const iframeSrc = raw.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const text = iframeSrc ? iframeSrc[1].trim() : raw;

  const latLngPatterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
  ];
  for (const pattern of latLngPatterns) {
    const match = text.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180
      ) {
        return { lat, lng };
      }
    }
  }

  // Embed URL Google Maps memakai urutan !2dLONGITUDE!3dLATITUDE
  const embedMatch = text.match(/!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/);
  if (embedMatch) {
    const lng = Number(embedMatch[1]);
    const lat = Number(embedMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { lat, lng };
    }
  }

  return null;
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
    saleStart: kt.penjualanMulai ?? kt.mulaiJual ?? null,
    saleEnd: kt.penjualanSelesai ?? kt.selesaiJual ?? null,
  };
}

function mapBundlePackage(pb) {
  const harga = Number(pb.harga || 0);
  const kuota = pb.kuota != null ? Number(pb.kuota) : null;
  const terjual = Number(pb.terjual || 0);
  const isiPaket = Math.max(
    1,
    Number(pb.jumlah ?? pb.jumlahTiket ?? pb.isiPaket ?? 2)
  );
  return {
    id: `pb-${pb.id}`,
    kategoriTiketId: pb.kategoriTiketId ?? pb.kategoriTiket?.id ?? null,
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

  const timezone = String(apiEvent.timezone || "").trim() || "Asia/Jakarta";
  const tzShort = getTimezoneShort(timezone);
  const start = formatDatePartsInTz(apiEvent.mulaiPada, timezone);
  const end = formatDatePartsInTz(apiEvent.selesaiPada, timezone);
  const timeText =
    start.hour && end.hour
      ? `${start.hour}.${start.minute} - ${end.hour}.${end.minute} ${tzShort}`
      : start.hour
        ? `${start.hour}.${start.minute} ${tzShort}`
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
  const address = String(apiEvent.alamat || "").trim() || venue;
  const rawFormat = String(apiEvent.format || "").toUpperCase();
  const isOnlineFallback = /online|daring|zoom|webinar/i.test(venue) && !apiEvent.kota;
  const format = ["OFFLINE", "ONLINE", "HYBRID"].includes(rawFormat)
    ? rawFormat
    : isOnlineFallback
      ? "ONLINE"
      : "OFFLINE";

  const descriptionLines = normalizeTextList(apiEvent.deskripsi);
  const termsLines = normalizeTermsList(apiEvent.syaratKetentuan);
  const benefitLines = normalizeTextList(apiEvent.benefit);
  const apiTags = normalizeTextList(apiEvent.tags);
  const ticketQuotaTotal = ticketTypes.reduce(
    (sum, t) => sum + (t.quota != null ? Number(t.quota) : 0),
    0
  );
  const capacity =
    apiEvent.capacity != null && Number(apiEvent.capacity) > 0
      ? Number(apiEvent.capacity)
      : ticketQuotaTotal;

  return {
    id: apiEvent.id,
    penyelenggaraId: apiEvent.penyelenggaraId ?? organizer?.id ?? null,
    slug: buildEventSlug(apiEvent),
    title: apiEvent.nama || "Acara LMI Event",
    category: categoryLabel,
    categoryKey,
    subCategory: subLabel,
    tags: apiTags.length > 0 ? apiTags : [categoryLabel, subLabel].filter(Boolean),
    categoryColor:
      EVENT_CATEGORY_COLORS[categoryKey] ||
      "bg-brand-50 text-brand-700 border-brand-200",
    badge: subLabel || categoryLabel,
    image: String(apiEvent.poster || "").trim(),
    alt: apiEvent.nama || "Poster acara",
    publishedAt: apiEvent.dibuatPada || apiEvent.mulaiPada || null,
    startAt: apiEvent.mulaiPada || null,
    endAt: apiEvent.selesaiPada || null,
    timezone,
    format,
    capacity,
    ageLimit: String(apiEvent.batasUsia || "").trim(),
    day: start.day || "-",
    month: start.month || "",
    year: start.year || "",
    city,
    venue,
    address,
    mapUrl: apiEvent.googleMapsLink || "",
    mapsUrl: apiEvent.googleMapsLink || "",
    location: parseGoogleMapsCoords(apiEvent.googleMapsLink),
    time: timeText,
    price: minPrice,
    priceLabel: minPrice.toLocaleString("id-ID"),
    ticketTypes,
    addons: [],
    spotsLeft: ticketQuotaTotal,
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
  const normalizedSlug = decodeURIComponent(String(slug || "")).trim().toLowerCase();
  const eventId = extractEventIdFromSlug(normalizedSlug);
  let targetEvent = null;

  if (eventId) {
    const candidate = await fetchJsonOmit(`/api/events/${encodeURIComponent(eventId)}`);
    if (candidate && !candidate.error) {
      const candidateSlug = buildEventSlug(candidate);
      if (
        /^\d+$/.test(normalizedSlug) ||
        candidateSlug === normalizedSlug ||
        !candidate.slug
      ) {
        targetEvent = candidate;
      }
    }
  }

  if (!targetEvent) {
    const list = await getPublicEvents();
    const matched = list.find(
      (item) => String(item.slug || "").toLowerCase() === normalizedSlug
    );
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
 * Mematuhi PR #13 (`benefit`, `syaratKetentuan`) dan PR #14
 * (`slug`, `format`, `alamat`, `timezone`, `capacity`, `batasUsia`, `tags`).
 */
export function buildBackendEventPayload(
  draft,
  { status = "PUBLISH", categories = [] } = {}
) {
  const posterRaw = typeof draft?.posterUrl === "string" ? draft.posterUrl.trim() : "";
  const posterDataRaw =
    typeof draft?.posterData === "string" ? draft.posterData.trim() : "";
  const isPendingDataPoster =
    posterDataRaw.startsWith("data:") || posterRaw.startsWith("data:");
  const safePoster =
    posterRaw && !posterRaw.startsWith("data:") && posterRaw.length <= 255
      ? posterRaw
      : null;

  const rawFormat = String(draft?.format || "OFFLINE").toUpperCase();
  const format = ["OFFLINE", "ONLINE", "HYBRID"].includes(rawFormat)
    ? rawFormat
    : "OFFLINE";

  const venueName = String(draft?.venueName || "").trim();
  const streetAddress = String(draft?.address || "").trim();
  const lokasiRaw =
    format === "ONLINE"
      ? String(draft?.onlineUrl || "Online").trim()
      : venueName || streetAddress;
  const lokasi = lokasiRaw ? lokasiRaw.slice(0, 200) : null;
  const alamat =
    format === "ONLINE"
      ? null
      : streetAddress
        ? streetAddress.slice(0, 255)
        : null;

  const cleanSlug = slugifyText(draft?.slug || "").slice(0, 220);
  const timezone =
    String(draft?.timezone || "Asia/Jakarta").trim().slice(0, 50) || "Asia/Jakarta";
  const rawCapacity = Number(draft?.capacity);
  const capacity =
    Number.isInteger(rawCapacity) && rawCapacity > 0 ? rawCapacity : null;
  const batasUsia = String(draft?.ageLimit || "").trim().slice(0, 50) || null;

  const tagsSource = Array.isArray(draft?.tags)
    ? draft.tags
    : String(draft?.tags || "")
        .split(",")
        .map((t) => t.trim());
  const tags = Array.from(
    new Set(
      tagsSource
        .map((item) => String(item || "").trim().replace(/^#+/, ""))
        .filter(Boolean)
        .map((item) => item.slice(0, 50))
    )
  ).slice(0, 20);

  const mapInputRaw = String(draft?.mapUrl || "").trim();
  const iframeSrcMatch = mapInputRaw.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const mapUrlRaw = iframeSrcMatch ? iframeSrcMatch[1].trim() : mapInputRaw;
  const parsedMapCoords = parseGoogleMapsCoords(mapUrlRaw);
  const manualLat =
    draft?.latitude !== "" && draft?.latitude != null ? Number(draft.latitude) : NaN;
  const manualLng =
    draft?.longitude !== "" && draft?.longitude != null ? Number(draft.longitude) : NaN;
  const hasManualCoords =
    Number.isFinite(manualLat) &&
    Number.isFinite(manualLng) &&
    Math.abs(manualLat) <= 90 &&
    Math.abs(manualLng) <= 180;

  let googleMapsLink = null;
  if (parsedMapCoords) {
    const isEmbedUrl = /\/maps\/embed/i.test(mapUrlRaw);
    googleMapsLink =
      !isEmbedUrl && mapUrlRaw.length <= 255
        ? mapUrlRaw
        : `https://www.google.com/maps?q=${parsedMapCoords.lat},${parsedMapCoords.lng}`;
  } else if (hasManualCoords) {
    googleMapsLink = `https://www.google.com/maps?q=${manualLat},${manualLng}`;
  } else if (mapUrlRaw && mapUrlRaw.length <= 255) {
    googleMapsLink = mapUrlRaw;
  }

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
    ...(cleanSlug ? { slug: cleanSlug } : {}),
    ...(!isPendingDataPoster ? { poster: safePoster } : {}),
    format,
    lokasi,
    alamat,
    googleMapsLink,
    kota: String(draft?.city || "").trim().slice(0, 100) || null,
    timezone,
    capacity,
    batasUsia,
    deskripsi: String(draft?.description || "").trim() || null,
    syaratKetentuan,
    benefit,
    tags,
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
    const err = new Error(json.error || "Gagal membuat acara di server.");
    err.status = res.status;
    throw err;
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
    const err = new Error(json.error || "Gagal memperbarui acara di server.");
    err.status = res.status;
    throw err;
  }
  invalidatePublicEventsCache();
  return json;
}

/**
 * Ubah data URI gambar (mis. hasil canvas JPEG/WEBP dari PosterUploader) menjadi Blob
 * yang siap diunggah ke POST /api/events/[id]/poster.
 */
export function dataUrlToPosterBlob(dataUrl) {
  const raw = String(dataUrl || "").trim();
  const match = raw.match(/^data:(image\/(?:jpeg|jpg|webp|png));base64,(.+)$/i);
  if (!match) return null;

  const mimeRaw = match[1].toLowerCase();
  const mime = mimeRaw === "image/jpg" ? "image/jpeg" : mimeRaw;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext = mime === "image/webp" ? "webp" : "jpg";
  return { blob: new Blob([bytes], { type: mime }), mime, ext };
}

/**
 * Unggah poster event (JPG atau WEBP, maks 5MB) ke POST /api/events/[id]/poster.
 * Menerima objek File/Blob maupun data URI (`data:image/jpeg;base64,...`).
 */
export async function uploadEventPoster(eventId, posterSource) {
  const numericEventId = Number(eventId);
  if (!Number.isInteger(numericEventId) || numericEventId <= 0) {
    throw new Error("ID event tidak valid untuk unggah poster.");
  }

  let fileBlob = null;
  let filename = `poster-${numericEventId}.jpg`;

  if (typeof posterSource === "string" && posterSource.startsWith("data:")) {
    const converted = dataUrlToPosterBlob(posterSource);
    if (!converted) {
      throw new Error("Format poster tidak didukung. Gunakan gambar JPG atau WEBP.");
    }
    fileBlob = converted.blob;
    filename = `poster-${numericEventId}.${converted.ext}`;
  } else if (posterSource && typeof posterSource.arrayBuffer === "function") {
    fileBlob = posterSource;
    const isWebp = String(posterSource.type || "").toLowerCase() === "image/webp";
    filename = posterSource.name || `poster-${numericEventId}.${isWebp ? "webp" : "jpg"}`;
  } else {
    throw new Error("File poster tidak valid.");
  }

  const formData = new FormData();
  formData.append("poster", fileBlob, filename);

  const res = await authFetch(
    `/api/events/${encodeURIComponent(numericEventId)}/poster`,
    {
      method: "POST",
      body: formData,
    }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || "Gagal mengunggah poster acara.");
    err.status = res.status;
    throw err;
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

/* ---------------- Buyer Checkout, Promo, & Midtrans API ---------------- */

const CHECKOUT_METHOD_MAP = {
  qris: "QRIS",
  "va-bca": "VA",
  ewallet: "EWALLET",
  QRIS: "QRIS",
  VA: "VA",
  EWALLET: "EWALLET",
};

export function mapCheckoutPaymentMethod(uiMethod) {
  return CHECKOUT_METHOD_MAP[uiMethod] || "QRIS";
}

/**
 * Validasi kode promo acara via POST /api/kode-promo/validate.
 */
export async function validatePromoCodeApi(eventId, kode, subtotal) {
  const res = await fetch("/api/kode-promo/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId: Number(eventId),
      kode: String(kode || "").trim(),
      ...(subtotal !== undefined ? { subtotal: Number(subtotal) } : {}),
    }),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Kode promo tidak valid atau sudah kedaluwarsa.");
  }
  return json;
}

/**
 * Buat pesanan tiket resmi via POST /api/pesanan.
 */
export async function createPesananApi(payload) {
  const res = await authFetch("/api/pesanan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || "Gagal membuat pesanan.");
    err.status = res.status;
    throw err;
  }
  invalidatePublicEventsCache();
  return json;
}

/**
 * Buat atau segarkan transaksi Midtrans Snap untuk pesanan berstatus MENUNGGU
 * via POST /api/payment/midtrans.
 */
export async function createMidtransPaymentApi(pesananId) {
  const res = await authFetch("/api/payment/midtrans", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pesananId: Number(pesananId) }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || "Gagal memulai transaksi Midtrans.");
    err.status = res.status;
    throw err;
  }
  return json;
}

/**
 * Cek status transaksi Midtrans terkini untuk pesanan via GET /api/payment/midtrans.
 */
export async function getMidtransStatusApi(pesananId) {
  const res = await authFetch(
    `/api/payment/midtrans?pesananId=${encodeURIComponent(pesananId)}`,
    { cache: "no-store" }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || "Gagal memeriksa status pembayaran.");
    err.status = res.status;
    throw err;
  }
  return json;
}
