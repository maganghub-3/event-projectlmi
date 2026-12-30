// Lapisan data & integrasi API riil untuk Dashboard Pembeli (/dashboard-user/*).
// Terhubung langsung ke:
//   - GET   /api/pesanan/me
//   - GET   /api/pesanan/[id]
//   - PATCH /api/pesanan/[id] (batalkan pesanan MENUNGGU)
//   - GET   /api/tiket/me
//   - POST  /api/tiket/me (perbarui nama pemegang tiket)
//   - GET   /api/tiket/[id]

import { resolveLandingEventBySlug } from "@/lib/public-event-store";
import { readOrders } from "@/lib/booking-store";
import { authFetch, getToken } from "@/lib/authClient";
import { buildEventSlug } from "@/features/events/api";

export function getBuyerOrders(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized || typeof window === "undefined") return [];
  return readOrders()
    .filter((order) => order.buyer?.email?.trim().toLowerCase() === normalized)
    .map((order) => ({
      ...order,
      event: order.event || resolveLandingEventBySlug(order.eventSlug),
    }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

const PAYMENT_LABELS = {
  VA: "Virtual Account",
  QRIS: "QRIS",
  EWALLET: "E-Wallet",
  KARTU_KREDIT: "Kartu Kredit",
  TUNAI: "Tunai",
  qris: "QRIS",
  "va-bca": "Virtual Account BCA",
  ewallet: "E-Wallet",
};

export function formatPaymentMethod(method) {
  if (!method) return null;
  return PAYMENT_LABELS[method] || method;
}

export function getZoneShort(timezone = "Asia/Jakarta") {
  if (timezone === "Asia/Makassar") return "WITA";
  if (timezone === "Asia/Jayapura") return "WIT";
  return "WIB";
}

export function formatEventTime(iso, timezone = "Asia/Jakarta") {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const hhmm = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  }).format(parsed);
  return `${hhmm} ${getZoneShort(timezone)}`;
}

export function mapApiEvent(apiEvent) {
  if (!apiEvent) return null;
  const timezone = apiEvent.timezone || "Asia/Jakarta";
  return {
    ...apiEvent,
    id: apiEvent.id,
    slug: buildEventSlug(apiEvent),
    title: apiEvent.nama || "Acara",
    venue: apiEvent.lokasi || "",
    city: apiEvent.kota || apiEvent.city || "",
    image: apiEvent.poster || apiEvent.image || "",
    mapUrl: apiEvent.googleMapsLink || apiEvent.mapUrl || "",
    startAt: apiEvent.mulaiPada || null,
    endAt: apiEvent.selesaiPada || null,
    timezone,
    time: formatEventTime(apiEvent.mulaiPada, timezone),
    status: apiEvent.status || "PUBLISH",
  };
}

function mapTicketStatusLabel(rawStatus, eventStatus) {
  if (rawStatus === "TERPAKAI") return "Sudah dipakai";
  if (rawStatus === "DIBATALKAN") return "Dibatalkan";
  if (eventStatus === "SELESAI" || eventStatus === "ENDED") return "Kedaluwarsa";
  return "Aktif";
}

export function mapApiPesananToOrder(pesanan) {
  if (!pesanan) return null;

  const items = Array.isArray(pesanan.item) ? pesanan.item : [];
  const event = mapApiEvent(pesanan.event);
  const payment = Array.isArray(pesanan.pembayaran)
    ? pesanan.pembayaran[0] || null
    : pesanan.pembayaran || null;

  const flatTickets = [];
  let totalQty = 0;

  for (const item of items) {
    const bundleSize = Number(item.paketBundling?.jumlah || 1);
    const itemQty = Number(item.jumlah || 0);
    totalQty += itemQty * bundleSize;

    const itemTickets = Array.isArray(item.tiket) ? item.tiket : [];
    itemTickets.forEach((tiket, slotIdx) => {
      flatTickets.push({
        id: tiket.id,
        code: tiket.kodeQr,
        holder: tiket.namaPemegang || pesanan.namaPembeli || "",
        identityNumber: tiket.noIdentitasPemegang || "",
        status: tiket.status || "VALID",
        itemPesananId: item.id,
        slotIndexInItem: slotIdx,
        ticketType:
          item.paketBundling?.nama || item.kategoriTiket?.nama || "Tiket",
      });
    });
  }

  const ticketTypeNames = items
    .map((item) => item.paketBundling?.nama || item.kategoriTiket?.nama)
    .filter(Boolean);
  const bundleName =
    items.find((item) => item.paketBundling?.nama)?.paketBundling?.nama || null;

  const subtotal = Number(pesanan.subtotal ?? 0);
  const discount = Number(pesanan.potongan ?? pesanan.diskon ?? 0);
  const serviceFee = Number(pesanan.biayaAdmin ?? pesanan.biayaLayanan ?? 0);
  const donation = Number(pesanan.donasi ?? 0);
  const total = Number(
    pesanan.total ??
      pesanan.totalBayar ??
      Math.max(0, subtotal - discount + serviceFee + donation)
  );

  return {
    id: String(pesanan.id),
    rawId: pesanan.id,
    number: pesanan.nomorPesanan || String(pesanan.id),
    status: pesanan.status || "MENUNGGU",
    createdAt: pesanan.dibuatPada || new Date().toISOString(),
    expiresAt: pesanan.kedaluwarsaPada || null,
    subtotal,
    discount,
    serviceFee,
    donation,
    total,
    qty: totalQty || items.length || 1,
    ticketTypeName: ticketTypeNames.join(", ") || "Tiket",
    bundleName,
    items,
    tickets: flatTickets.map((t) => t.code),
    ticketIds: flatTickets.map((t) => t.id),
    ticketItems: flatTickets,
    ticketStatuses: flatTickets.map((t) =>
      mapTicketStatusLabel(t.status, event?.status)
    ),
    attendees: flatTickets.map((t) => ({
      name: t.holder,
      ticketStatus: t.status,
      ticketId: t.id,
      itemPesananId: t.itemPesananId,
      slotIndexInItem: t.slotIndexInItem,
    })),
    buyer: {
      name: pesanan.namaPembeli || pesanan.pengguna?.nama || "",
      email: pesanan.emailPembeli || pesanan.pengguna?.email || "",
      phone: pesanan.teleponPembeli || "",
    },
    payment,
    paymentMethod: formatPaymentMethod(payment?.metode),
    event,
  };
}

const ORDERS_CACHE_TTL_MS = 15_000;
let cachedOrdersSummary = { key: "", at: 0, data: null, promise: null };
let cachedOrdersDetailed = { key: "", at: 0, data: null, promise: null };
const eventMetaCache = new Map();

async function fetchPublicEventMeta(eventId) {
  const numId = Number(eventId);
  if (!Number.isInteger(numId) || numId <= 0) return null;
  if (eventMetaCache.has(numId)) return eventMetaCache.get(numId);

  const promise = fetch(`/api/events/${encodeURIComponent(numId)}`, {
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const ev = await res.json().catch(() => null);
      if (!ev || !ev.id) return null;
      return {
        poster: ev.poster || "",
        kota: ev.kota || "",
        alamat: ev.alamat || "",
        googleMapsLink: ev.googleMapsLink || "",
        mulaiPada: ev.mulaiPada || null,
        selesaiPada: ev.selesaiPada || null,
        timezone: ev.timezone || "Asia/Jakarta",
        format: ev.format || "OFFLINE",
        organizerName: ev.penyelenggara?.nama || "",
      };
    })
    .catch(() => null);

  eventMetaCache.set(numId, promise);
  const resolved = await promise;
  if (resolved) {
    eventMetaCache.set(numId, resolved);
  } else {
    eventMetaCache.delete(numId);
  }
  return resolved;
}

function mergeEventWithMeta(event, meta) {
  if (!event || !meta) return event;
  const timezone = event.timezone || meta.timezone || "Asia/Jakarta";
  const startAt = event.startAt || meta.mulaiPada || null;
  return {
    ...event,
    poster: event.poster || meta.poster || "",
    image: event.image || meta.poster || "",
    city: event.city || meta.kota || "",
    kota: event.kota || meta.kota || "",
    address: event.address || meta.alamat || "",
    mapUrl: event.mapUrl || meta.googleMapsLink || "",
    startAt,
    endAt: event.endAt || meta.selesaiPada || null,
    timezone,
    time: event.time || formatEventTime(startAt, timezone),
    format: event.format || meta.format || "OFFLINE",
    organizerName: event.organizerName || meta.organizerName || "",
  };
}

export function invalidateBuyerOrdersCache() {
  cachedOrdersSummary = { key: "", at: 0, data: null, promise: null };
  cachedOrdersDetailed = { key: "", at: 0, data: null, promise: null };
}

/**
 * Ambil daftar pesanan pembeli dari GET /api/pesanan/me.
 * - Secara default (`includeDetails: false`) hanya 1 request agar halaman Beranda & Pesanan cepat.
 * - Jika `includeDetails: true` (halaman Tiket Saya), hanya melengkapi detail tiket untuk pesanan DIBAYAR.
 * - Dilengkapi cache memori 15 detik + deduplikasi request agar pindah tab instan.
 */
export async function loadBuyerOrders(
  email,
  { includeDetails = false, force = false } = {}
) {
  const token = getToken();
  if (!token) return getBuyerOrders(email);

  const cacheBucket = includeDetails ? cachedOrdersDetailed : cachedOrdersSummary;
  const cacheKey = `${token.slice(-12)}:${includeDetails ? "full" : "summary"}`;
  const now = Date.now();

  if (
    !force &&
    cacheBucket.key === cacheKey &&
    cacheBucket.data &&
    now - cacheBucket.at < ORDERS_CACHE_TTL_MS
  ) {
    return cacheBucket.data;
  }

  if (!force && cacheBucket.key === cacheKey && cacheBucket.promise) {
    return cacheBucket.promise;
  }

  const runFetch = (async () => {
    const response = await authFetch("/api/pesanan/me?page=1&limit=50", {
      cache: "no-store",
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return [];
      }
      throw new Error("Pesanan belum dapat dimuat.");
    }

    const json = await response.json().catch(() => ({}));
    const rows = Array.isArray(json.data) ? json.data : [];

    if (!includeDetails) {
      return rows.map(mapApiPesananToOrder).filter(Boolean);
    }

    // Hanya ambil detail /api/pesanan/[id] untuk pesanan DIBAYAR yang butuh daftar tiket QR
    const enriched = await Promise.all(
      rows.map(async (row) => {
        if (row.status !== "DIBAYAR") {
          return mapApiPesananToOrder(row);
        }
        try {
          const detailRes = await authFetch(`/api/pesanan/${row.id}`, {
            cache: "no-store",
          });
          if (detailRes.ok) {
            const detail = await detailRes.json().catch(() => null);
            if (detail && detail.id) return mapApiPesananToOrder(detail);
          }
        } catch {
          // Gunakan ringkasan bila detail gagal diambil
        }
        return mapApiPesananToOrder(row);
      })
    );

    const mappedList = enriched.filter(Boolean);
    const uniqueEventIds = Array.from(
      new Set(
        mappedList
          .map((ord) => ord.event?.id)
          .filter((id) => Number.isInteger(Number(id)) && Number(id) > 0)
      )
    );
    if (uniqueEventIds.length > 0) {
      const metaEntries = await Promise.all(
        uniqueEventIds.map(async (eid) => [Number(eid), await fetchPublicEventMeta(eid)])
      );
      const metaById = new Map(metaEntries);
      return mappedList.map((ord) =>
        ord.event?.id
          ? { ...ord, event: mergeEventWithMeta(ord.event, metaById.get(Number(ord.event.id))) }
          : ord
      );
    }

    return mappedList;
  })();

  cacheBucket.key = cacheKey;
  cacheBucket.promise = runFetch;

  try {
    const result = await runFetch;
    cacheBucket.data = result;
    cacheBucket.at = Date.now();
    return result;
  } finally {
    if (cacheBucket.promise === runFetch) {
      cacheBucket.promise = null;
    }
  }
}

/**
 * Ambil detail 1 pesanan pembeli dari GET /api/pesanan/[id].
 */
export async function loadBuyerOrderDetail(id, nomorPesanan) {
  const query = nomorPesanan
    ? `?nomorPesanan=${encodeURIComponent(nomorPesanan)}`
    : "";
  const res = await authFetch(
    `/api/pesanan/${encodeURIComponent(id)}${query}`,
    {
      cache: "no-store",
    }
  );
  if (res.status === 404) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal memuat detail pesanan.");
  }
  return mapApiPesananToOrder(json.data || json);
}

/**
 * Batalkan pesanan berstatus MENUNGGU lewat PATCH /api/pesanan/[id].
 */
export async function cancelBuyerOrder(id, nomorPesanan) {
  const res = await authFetch(`/api/pesanan/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status: "DIBATALKAN",
      ...(nomorPesanan ? { nomorPesanan } : {}),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal membatalkan pesanan.");
  }
  invalidateBuyerOrdersCache();
  return json;
}

/**
 * Ambil detail 1 tiket beserta QR Code dari GET /api/tiket/[id].
 */
export async function loadBuyerTicketDetail(ticketId) {
  const res = await authFetch(`/api/tiket/${encodeURIComponent(ticketId)}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Tiket tidak ditemukan.");
  }
  const raw = json.data || json;
  const itemPesanan = raw.itemPesanan || null;
  const pesanan = itemPesanan?.pesanan || null;
  let event = mapApiEvent(pesanan?.event);
  if (event?.id && !event.image) {
    const meta = await fetchPublicEventMeta(event.id);
    event = mergeEventWithMeta(event, meta);
  }
  return {
    id: raw.id,
    code: raw.kodeQr,
    qrCodeDataUrl: raw.qrCode || "",
    status: raw.status || "VALID",
    holder: raw.namaPemegang || pesanan?.namaPembeli || "",
    identityNumber: raw.noIdentitasPemegang || "",
    type:
      itemPesanan?.paketBundling?.nama ||
      itemPesanan?.kategoriTiket?.nama ||
      "Tiket",
    event,
    order: pesanan
      ? {
          id: String(pesanan.id),
          number: pesanan.nomorPesanan || String(pesanan.id),
          status: pesanan.status,
          ticketTypeName:
            itemPesanan?.paketBundling?.nama ||
            itemPesanan?.kategoriTiket?.nama ||
            "Tiket",
          event,
        }
      : { id: "", event },
  };
}

/**
 * Perbarui daftar pemegang tiket untuk 1 item pesanan lewat POST /api/tiket/me.
 */
export async function updateBuyerTicketHolders(
  itemPesananId,
  pemegang = [],
  nomorPesanan
) {
  const res = await authFetch("/api/tiket/me", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      itemPesananId: Number(itemPesananId),
      pemegang,
      ...(nomorPesanan ? { nomorPesanan } : {}),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Nama pemegang tiket belum dapat disimpan.");
  }
  invalidateBuyerOrdersCache();
  return json.data || [];
}

export function getOrderStatus(order, now = Date.now()) {
  const serverNow = now + Number(order.serverOffsetMs || 0);
  if (order.refundStatus) {
    return (
      {
        DIAJUKAN: "Refund",
        DIPROSES: "Refund",
        DISETUJUI: "Refund",
        DITOLAK: "Berhasil",
      }[order.refundStatus] || "Refund"
    );
  }
  if (order.status === "MENUNGGU") {
    return order.expiresAt && new Date(order.expiresAt).getTime() <= serverNow
      ? "Kedaluwarsa"
      : "Menunggu pembayaran";
  }
  if (order.status === "DIBAYAR") return "Berhasil";
  if (order.status === "KEDALUWARSA") return "Kedaluwarsa";
  if (order.status === "DIBATALKAN") return "Dibatalkan";
  if (order.status === "paid") return "Berhasil";
  if (order.status === "cancelled") return "Dibatalkan";
  if (order.status === "expired") return "Kedaluwarsa";
  if (
    order.status === "pending_payment" &&
    order.expiresAt &&
    new Date(order.expiresAt).getTime() <= serverNow
  ) {
    return "Kedaluwarsa";
  }
  if (order.status === "pending_payment") return "Menunggu pembayaran";
  return "Diproses";
}

export function formatEventDate(event) {
  if (!event) return "Jadwal belum tersedia";
  if (event.startAt) {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: event.timezone || "Asia/Jakarta",
    }).format(new Date(event.startAt));
  }
  return [event.day, event.month, event.year].filter(Boolean).join(" ") || "Jadwal belum tersedia";
}

export function getEventStartDate(event) {
  if (!event) return null;
  if (event.startAt) {
    const parsed = new Date(event.startAt);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const month = [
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
  ].indexOf(event.month);
  if (month < 0) return null;
  const parsed = new Date(Number(event.year), month, Number(event.day));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
