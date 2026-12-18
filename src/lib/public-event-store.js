// Jembatan frontend: event EO yang sudah PUBLISHED ikut tampil di halaman
// detail publik tanpa database. Saat backend tersedia, file ini bisa diganti
// adapter fetch tanpa mengubah komponen halaman.

import { getSellableTickets } from "@/lib/event-tickets";
import {
  CATEGORIES,
  DEFAULT_CONTACT_ROLE,
  normalizeInternationalWhatsapp,
} from "@/lib/schemas/event-wizard";
import { INITIAL_EVENTS } from "@/app/landing/data";
import { organizerSlug } from "@/lib/slug";
import { getVerificationBadge } from "@/app/dashboard-eo/_data/eo-dashboard-data";

// Versi key baru agar data uji coba/dummy lama di localStorage otomatis bersih.
const STORAGE_KEY = "lmi_public_events_v2";
const EMPTY_EVENTS = [];
const listeners = new Set();
let snapshotCache = null;

function subscribe(listener) {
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
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  listeners.forEach((listener) => listener());
}

export function getPublicEventsSnapshot() {
  const raw = typeof window === "undefined" ? null : window.localStorage.getItem(STORAGE_KEY);
  const key = raw ?? "default";
  if (!snapshotCache || snapshotCache.key !== key) {
    snapshotCache = { key, value: readAll() };
  }
  return snapshotCache.value;
}

export function getPublicEventsServerSnapshot() {
  return EMPTY_EVENTS;
}

export function subscribePublicEvents(listener) {
  return subscribe(listener);
}

const MONTH_ID = {
  Jan: "Jan", Feb: "Feb", Mar: "Mar", Apr: "Apr", May: "Mei", Jun: "Jun",
  Jul: "Jul", Aug: "Agu", Sep: "Sep", Oct: "Okt", Nov: "Nov", Dec: "Des",
  Mei: "Mei", Agu: "Agu", Okt: "Okt", Des: "Des",
  Januari: "Jan", Februari: "Feb", Maret: "Mar", April: "Apr", Juni: "Jun",
  Juli: "Jul", Agustus: "Agu", September: "Sep", Oktober: "Okt", November: "Nov", Desember: "Des",
};

import { EVENT_CATEGORY_COLORS } from "@/constants/event-categories";

const CATEGORY_COLORS = EVENT_CATEGORY_COLORS;

function dateParts(iso, timeZone) {
  if (!iso) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone || "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const pick = (type) => parts.find((part) => part.type === type)?.value || "";
  return {
    day: pick("day"),
    month: MONTH_ID[pick("month")] || pick("month"),
    year: pick("year"),
    hour: pick("hour"),
    minute: pick("minute"),
  };
}

function socialLinks(profile) {
  const socials = profile?.socials || {};
  return [
    socials.instagram && {
      name: "Instagram",
      icon: "instagram",
      href: `https://instagram.com/${String(socials.instagram).replace(/^@/, "")}`,
    },
    socials.tiktok && {
      name: "TikTok",
      icon: "tiktok",
      href: `https://tiktok.com/${String(socials.tiktok).replace(/^@/, "")}`,
    },
    socials.website && {
      name: "Situs web",
      icon: "globe",
      href: String(socials.website).startsWith("http")
        ? socials.website
        : `https://${socials.website}`,
    },
  ].filter(Boolean);
}

// Koordinat perkiraan per kota. Dipakai hanya bila EO belum mengisi tautan peta
// dengan koordinat. TODO: ganti geocoding sungguhan saat backend tersedia.
const CITY_COORDINATES = [
  [/jakarta\s*selatan/i, -6.220338, 106.80575],
  [/jakarta\s*pusat/i, -6.1944, 106.8229],
  [/jakarta\s*barat/i, -6.1780, 106.7390],
  [/jakarta\s*timur/i, -6.2250, 106.9000],
  [/jakarta\s*utara/i, -6.1250, 106.8500],
  [/jakarta|dki/i, -6.2088, 106.8456],
  [/bandung/i, -6.9175, 107.6191],
  [/yogyakarta|jogja/i, -7.7956, 110.3695],
  [/surabaya/i, -7.2575, 112.7521],
  [/solo|surakarta/i, -7.5755, 110.8243],
  [/seminyak|bali|denpasar/i, -8.6913, 115.1685],
  [/semarang/i, -6.9667, 110.4167],
  [/malang/i, -7.9666, 112.6326],
  [/makassar/i, -5.1404, 119.4432],
  [/medan/i, 3.5952, 98.6722],
  [/palembang/i, -2.9909, 104.7961],
  [/depok/i, -6.4025, 106.7942],
  [/tangerang/i, -6.1783, 106.6319],
  [/bekasi/i, -6.2349, 106.9896],
];

export function isShortMapLink(url) {
  return /maps\.app\.goo\.gl|goo\.gl\/maps/i.test(String(url || ""));
}

export function extractMapUrlFromInput(raw = "") {
  const text = String(raw || "").trim();
  if (!text) return "";
  const iframeSrc = text.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  return iframeSrc ? iframeSrc[1].trim() : text;
}

export function parseMapCoordinates(url) {
  const text = extractMapUrlFromInput(url);
  if (!text) return null;

  const latLngMatch =
    text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
    text.match(/[?&](?:q|ll|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)(-?\d+(?:\.\d+)?)/i) ||
    text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (latLngMatch) {
    const lat = Number(latLngMatch[1]);
    const lng = Number(latLngMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }

  // Format embed Google Maps (/maps/embed?pb=...): !2d adalah longitude, !3d adalah latitude
  const embedMatch = text.match(/!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/);
  if (embedMatch) {
    const lng = Number(embedMatch[1]);
    const lat = Number(embedMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }

  return null;
}

function safeLocation(mapUrl, city = "", coords = {}) {
  const hasManual =
    coords.lat !== null &&
    coords.lat !== undefined &&
    coords.lat !== "" &&
    coords.lng !== null &&
    coords.lng !== undefined &&
    coords.lng !== "";
  if (hasManual) {
    const manualLat = Number(coords.lat);
    const manualLng = Number(coords.lng);
    if (Number.isFinite(manualLat) && Number.isFinite(manualLng)) {
      return { lat: manualLat, lng: manualLng };
    }
  }

  const coordinate = parseMapCoordinates(mapUrl);
  if (coordinate) return coordinate;

  const match = CITY_COORDINATES.find(([pattern]) => pattern.test(String(city || "")));
  return match
    ? { lat: match[1], lng: match[2] }
    : { lat: -6.2088, lng: 106.8456 };
}

// Draft EO -> bentuk netral yang disimpan sebagai event publik.
export function toPublicRecord(event, profile) {
  const start = dateParts(event.startAt, event.timezone);
  const end = dateParts(event.endAt, event.timezone);
  const tickets = (event.tickets || []).map((ticket) => ({
    id: ticket.id,
    name: ticket.name,
    description: ticket.description || "",
    benefits: Array.isArray(ticket.benefits) ? ticket.benefits.filter(Boolean) : [],
    includedItems: Array.isArray(ticket.includedItems) ? ticket.includedItems : [],
    attendeeFields: Array.isArray(ticket.attendeeFields) ? ticket.attendeeFields : [],
    stageGroup: ticket.stageGroup || "",
    price: Number(ticket.price || 0),
    quota: Number(ticket.quota || 0),
    sold: Number(ticket.sold || 0),
    paused: Boolean(ticket.paused),
    saleStart: ticket.saleStart || "",
    saleEnd: ticket.saleEnd || "",
    admits: Number(ticket.admits || 1),
  }));

  return {
    id: event.id,
    remoteId: event.remoteId ?? null,
    slug: event.slug,
    penyelenggaraId: event.penyelenggaraId,
    organizerSlug: profile?.slug || organizerSlug(profile?.name || ""),
    organizerName: profile?.name || "Penyelenggara",
    organizerLogo: profile?.logoData || profile?.logo || "/images/lmi-logo.png",
    organizerTagline: profile?.description || "Penyelenggara mitra LMI Event.",
    organizerSocials: socialLinks(profile),
    organizerVerification: getVerificationBadge(profile),
    organizerPublicEmail: profile?.publicEmail || "",
    organizerWhatsapp: profile?.whatsapp || "",
    organizerCity: profile?.kota || "",
    organizerKategori: Array.isArray(profile?.kategori) ? profile.kategori : [],
    organizerBanner: profile?.bannerData || profile?.banner || "",
    // Kontak panitia di tingkat acara (dipakai internal/server & Tiket Saya pembeli lunas).
    contactRole: String(event.contactRole || "").trim() || DEFAULT_CONTACT_ROLE,
    contactPersonName: String(event.contactPersonName || "").trim(),
    enableWhatsappContact: Boolean(event.enableWhatsappContact),
    contactWhatsapp:
      normalizeInternationalWhatsapp(event.contactWhatsapp || "") || "",
    enableEmailContact: Boolean(event.enableEmailContact),
    contactEmail: String(event.contactEmail || "").trim(),
    publicContactConsent: Boolean(event.publicContactConsent),
    contactHiddenByAdmin: Boolean(event.contactHiddenByAdmin),
    contactName: String(event.contactPersonName || event.contactName || "").trim(),
    title: event.title,
    categoryId: event.categoryId,
    category: CATEGORIES.find((item) => item.id === event.categoryId)?.label || "Acara",
    tags: Array.isArray(event.tags) ? event.tags : [],
    format: event.format,
    poster: event.posterData || event.posterUrl || "/images/lmi-logo.png",
    description: event.description || "",
    benefits: Array.isArray(event.benefits)
      ? event.benefits.map((item) => String(item || "").trim()).filter(Boolean)
      : [],
    terms: event.terms || "",
    startAt: event.startAt,
    endAt: event.endAt,
    timezone: event.timezone || "Asia/Jakarta",
    day: start?.day || "",
    month: start?.month || "",
    year: start?.year || "",
    time: start && end ? `${start.hour}.${start.minute} - ${end.hour}.${end.minute}` : "-",
    venueName: event.venueName || "",
    address: event.address || "",
    city: event.city || "",
    mapUrl: event.mapUrl || "",
    mapLink: event.mapUrl || "",
    latitude: event.latitude === "" || event.latitude == null ? null : Number(event.latitude),
    longitude: event.longitude === "" || event.longitude == null ? null : Number(event.longitude),
    location: safeLocation(event.mapUrl, event.city, {
      lat: event.latitude,
      lng: event.longitude,
    }),
    capacity: Number(event.capacity || 0),
    tickets,
    addons: Array.isArray(event.addons)
      ? event.addons.map((addon) => ({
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
    publishedAt: event.publishedAt || new Date().toISOString(),
  };
}

export function publishPublicEvent(event, profile) {
  if (!event?.slug) return null;
  const record = toPublicRecord(event, profile);
  const next = [record, ...readAll().filter((item) => item.slug !== record.slug)];
  writeAll(next);
  return record;
}

export function unpublishPublicEvent({ id, remoteId, slug } = {}) {
  const current = readAll();
  if (!current.length) return;
  const next = current.filter((item) => {
    if (id != null && String(item.id) === String(id)) return false;
    if (remoteId != null && item.remoteId != null && String(item.remoteId) === String(remoteId)) {
      return false;
    }
    if (slug && String(item.slug || "").toLowerCase() === String(slug).toLowerCase()) {
      return false;
    }
    return true;
  });
  if (next.length !== current.length) {
    writeAll(next);
  }
}

export function prunePublicEventsAgainstServer(serverEvents = []) {
  if (!Array.isArray(serverEvents)) return;
  const current = readAll();
  if (!current.length) return;

  const activeSlugs = new Set(
    serverEvents.map((ev) => String(ev?.slug || "").toLowerCase()).filter(Boolean)
  );
  const activeIds = new Set(
    serverEvents.map((ev) => (ev?.id != null ? String(ev.id) : "")).filter(Boolean)
  );

  const next = current.filter((item) => {
    const slugMatch = activeSlugs.has(String(item.slug || "").toLowerCase());
    const idMatch = item.remoteId != null && activeIds.has(String(item.remoteId));
    return slugMatch || idMatch;
  });

  if (next.length !== current.length) {
    writeAll(next);
  }
}

// Event publik hasil EO -> bentuk yang dipakai EventDetailView / tiket view.
export function toLandingEvent(record, now = new Date()) {
  if (!record) return null;
  const sellable = getSellableTickets({ tickets: record.tickets }, now);
  const allTickets = record.tickets || [];
  const sold = allTickets.reduce((sum, ticket) => sum + Number(ticket.sold || 0), 0);
  const spotsLeft = allTickets.reduce(
    (sum, ticket) => sum + Math.max(0, Number(ticket.quota || 0) - Number(ticket.sold || 0)) * Number(ticket.admits || 1),
    0
  );
  const priceSource = sellable.length ? sellable : allTickets;
  const minPrice = priceSource.length
    ? Math.min(...priceSource.map((ticket) => Number(ticket.price || 0)))
    : 0;
  const description = String(record.description || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const terms = Array.isArray(record.terms)
    ? record.terms.map((line) => String(line || "").trim()).filter(Boolean)
    : String(record.terms || "")
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean);
  const explicitBenefits = Array.isArray(record.benefits)
    ? record.benefits.map((item) => String(item || "").trim()).filter(Boolean)
    : [];
  const ticketBenefits = Array.from(
    new Set(
      allTickets
        .flatMap((ticket) => (Array.isArray(ticket.benefits) ? ticket.benefits : []))
        .map((item) => String(item || "").trim())
        .filter(Boolean)
    )
  );
  const highlights = explicitBenefits.length > 0 ? explicitBenefits : ticketBenefits;
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    category: record.category,
    categoryKey: record.categoryId || "all",
    tags: Array.isArray(record.tags) ? record.tags : [],
    categoryColor: CATEGORY_COLORS[record.categoryId] || "bg-slate-100 text-slate-700 border-slate-200",
    badge: "Acara EO",
    image: record.poster || "/images/lmi-logo.png",
    alt: `Poster ${record.title}`,
    day: record.day,
    month: record.month,
    year: record.year,
    startAt: record.startAt || "",
    endAt: record.endAt || "",
    publishedAt: record.publishedAt || "",
    format: record.format || "OFFLINE",
    timezone: record.timezone || "Asia/Jakarta",
    time: record.time,
    contactHiddenByAdmin: Boolean(record.contactHiddenByAdmin),
    city: record.city,
    venue: record.venueName,
    address: record.address,
    mapUrl: record.mapUrl || "",
    isShortMapLink: isShortMapLink(record.mapUrl),
    location: safeLocation(record.mapUrl, record.city, {
      lat: record.latitude,
      lng: record.longitude,
    }),
    price: minPrice,
    priceLabel: minPrice.toLocaleString("id-ID"),
    spotsLeft,
    attendeesCount: sold ? `${sold}` : "0",
    host: record.organizerName,
    description: description.length ? description : ["Deskripsi belum tersedia."],
    highlights,
    terms,
    ticketTypes: sellable.map((ticket) => ({
      id: ticket.id,
      name: ticket.name,
      desc: ticket.description || "",
      badge: Number(ticket.admits) > 1 ? `Paket ${ticket.admits} orang` : "Tersedia",
      originalPrice: null,
      price: Number(ticket.price || 0),
      ticketCount: Number(ticket.admits || 1),
      perks:
        Array.isArray(ticket.benefits) && ticket.benefits.length > 0
          ? ticket.benefits
          : ticket.description
            ? [ticket.description]
            : [],
      includedItems: Array.isArray(ticket.includedItems) ? ticket.includedItems : [],
      attendeeFields: Array.isArray(ticket.attendeeFields) ? ticket.attendeeFields : [],
      quota: Number(ticket.admits) > 1 ? Number(ticket.quota || 0) : 0,
      sold: Number(ticket.sold || 0),
      saleStart: ticket.saleStart,
      saleEnd: ticket.saleEnd,
    })),
    addons: Array.isArray(record.addons)
      ? record.addons
          .filter((addon) => addon.active !== false)
          .map((addon) => ({
            id: addon.id,
            name: addon.name || "",
            description: addon.description || "",
            price: Number(addon.price || 0),
            quota: Number(addon.quota || 0),
            sold: Number(addon.sold || 0),
            maxPerOrder: Number(addon.maxPerOrder || 3),
            pickupMode: addon.pickupMode === "DELIVERY" ? "DELIVERY" : "VENUE",
            variantLabel: addon.variantLabel || "",
            variants: Array.isArray(addon.variants) ? addon.variants : [],
          }))
      : [],
    organizer: {
      name: record.organizerName,
      slug: record.organizerSlug || organizerSlug(record.organizerName || ""),
      logo: record.organizerLogo || "/images/lmi-logo.png",
      tagline: record.organizerTagline || "Penyelenggara mitra LMI Event.",
      description: record.organizerTagline || "",
      socials: record.organizerSocials || [],
      verification: record.organizerVerification || "",
      kota: record.organizerCity || "",
      kategori: record.organizerKategori || [],
      banner: record.organizerBanner || "",
    },
    // Pengaturan tampilan kontak publik (email panitia TIDAK pernah dikirim ke klien).
    publicContact: {
      displayRole: record.contactRole || DEFAULT_CONTACT_ROLE,
      personName:
        record.publicContactConsent && record.contactPersonName
          ? record.contactPersonName
          : "",
      allowPublicPersonName: Boolean(
        record.publicContactConsent && record.contactPersonName
      ),
      enableWhatsapp: Boolean(record.enableWhatsappContact),
      whatsapp: record.enableWhatsappContact
        ? normalizeInternationalWhatsapp(
            record.contactWhatsapp || record.organizerWhatsapp || ""
          ) || ""
        : "",
      enableEmail: Boolean(record.enableEmailContact),
    },
  };
}

export function findPublicRecord(slug) {
  return readAll().find((item) => item.slug === slug) || null;
}

export function findEventBySlug(slug) {
  return findPublicRecord(slug) || INITIAL_EVENTS.find((event) => event.slug === slug) || null;
}

export function resolveLandingEventBySlug(slug) {
  const pub = findPublicRecord(slug);
  if (pub) return toLandingEvent(pub);
  return INITIAL_EVENTS.find((event) => event.slug === slug) || null;
}
