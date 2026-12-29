import { authFetch } from "../../lib/authClient.js";
import {
  buildEventSlug,
  formatEventDateRange,
  getMyEvents,
  isEventEnded,
} from "./api.js";

function formatShortDateId(iso) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function extractNumericRemoteEventId(rawId) {
  const str = String(rawId || "").trim();
  if (!str) return null;
  if (/^\d+$/.test(str)) return Number(str);
  const apiMatch = str.match(/^api-(\d+)$/);
  if (apiMatch) return Number(apiMatch[1]);
  return null;
}

function mapBackendEventStatus(status, apiEvent = null) {
  const upper = String(status || "").toUpperCase();
  if (upper === "PUBLISH" || upper === "PUBLISHED") {
    return apiEvent && isEventEnded(apiEvent) ? "selesai" : "aktif";
  }
  if (upper === "ENDED" || upper === "SELESAI") return "selesai";
  if (upper === "DRAFT") return "draft";
  if (upper === "DIHAPUS" || upper === "DIBATALKAN") return "batal";
  return "draft";
}

function mapPaymentMethodLabel(pembayaran) {
  const pay = Array.isArray(pembayaran) ? pembayaran[0] : pembayaran;
  const metode = String(pay?.metode || "").toUpperCase();
  if (metode === "VA") return "Virtual Account";
  if (metode === "QRIS") return "QRIS";
  if (metode === "EWALLET") return "E-Wallet";
  if (metode === "KARTU_KREDIT") return "Kartu Kredit";
  if (metode === "TUNAI") return "Tunai";
  return metode || "-";
}

/**
 * Ambil seluruh pesanan pada event milik EO dari GET /api/pesanan.
 */
export async function getEoOrders({ page = 1, limit = 100 } = {}) {
  const res = await authFetch(
    `/api/pesanan?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`,
    { cache: "no-store" }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || "Gagal mengambil daftar pesanan EO.");
  }
  return Array.isArray(json?.data) ? json.data : [];
}

/**
 * Ambil seluruh tiket peserta pada event milik EO dari GET /api/tiket.
 */
export async function getEoTickets({ page = 1, limit = 100 } = {}) {
  const res = await authFetch(
    `/api/tiket?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`,
    { cache: "no-store" }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || "Gagal mengambil daftar tiket peserta EO.");
  }
  return Array.isArray(json?.data) ? json.data : [];
}

/**
 * Validasi check-in tiket via POST /api/validasi-tiket.
 */
export async function validateEoTicketCheckIn({ kodeQr, metode = "MANUAL" }) {
  const res = await authFetch("/api/validasi-tiket", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kodeQr: String(kodeQr || "").trim(),
      metode,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || json?.alasan || "Validasi tiket gagal.");
    err.status = res.status;
    throw err;
  }
  return json;
}

/**
 * Ubah data GET /api/tiket menjadi baris peserta untuk PesertaPanel & RingkasanPanel.
 */
export function mapApiTicketsToAttendeeRows(tickets = []) {
  if (!Array.isArray(tickets)) return [];
  return tickets
    .filter((t) => t && t.kodeQr)
    .map((t) => {
      const item = t.itemPesanan || {};
      const pesanan = item.pesanan || {};
      const event = pesanan.event || {};
      const bundleSize = Math.max(1, Number(item.paketBundling?.jumlah || 1));
      const totalItemUnits = Math.max(1, Number(item.jumlah || 1) * bundleSize);
      const itemSubtotal = Number(item.subtotal ?? pesanan.total ?? 0);
      const unitTotal = Math.round(itemSubtotal / totalItemUnits);
      const checkedIn = String(t.status || "").toUpperCase() === "TERPAKAI";
      const cancelled = String(t.status || "").toUpperCase() === "DIBATALKAN";

      return {
        id: t.kodeQr,
        ticketId: t.id,
        orderId: pesanan.nomorPesanan || String(pesanan.id || ""),
        remoteOrderId: pesanan.id ?? null,
        isServerTicket: true,
        eventId: event.id != null ? `api-${event.id}` : "",
        remoteEventId: event.id ?? null,
        eventTitle: event.nama || "Acara",
        name: t.namaPemegang || pesanan.namaPembeli || pesanan.pengguna?.nama || "Peserta",
        email: pesanan.emailPembeli || pesanan.pengguna?.email || "-",
        identityNumber: t.noIdentitasPemegang || "",
        ticketType:
          item.paketBundling?.nama || item.kategoriTiket?.nama || "Tiket",
        qty: 1,
        total: unitTotal,
        payment: mapPaymentMethodLabel(pesanan.pembayaran),
        orderStatus: pesanan.status || "DIBAYAR",
        orderDate: formatShortDateId(t.dibuatPada || pesanan.dibuatPada),
        ticketStatus: checkedIn
          ? "sudah masuk"
          : cancelled
            ? "dibatalkan"
            : "aktif",
        checkedIn,
        merchRedeemed: false,
        merchItems: [],
        hasMerch: false,
      };
    });
}

/**
 * Ubah data GET /api/pesanan menjadi baris pesanan untuk PesananPanel & /dashboard-eo/transaksi.
 */
export function mapApiPesananToEoOrderRows(pesananList = [], tickets = []) {
  if (!Array.isArray(pesananList)) return [];

  const ticketsByPesananId = new Map();
  for (const t of Array.isArray(tickets) ? tickets : []) {
    const pid = t?.itemPesanan?.pesanan?.id ?? t?.itemPesanan?.pesananId;
    if (pid == null) continue;
    const list = ticketsByPesananId.get(pid) || [];
    list.push(t);
    ticketsByPesananId.set(pid, list);
  }

  return pesananList.map((p) => {
    const items = Array.isArray(p.item) ? p.item : [];
    const totalQty = items.reduce((sum, it) => {
      const units = Math.max(1, Number(it.paketBundling?.jumlah || 1));
      return sum + Number(it.jumlah || 0) * units;
    }, 0);
    const ticketNames = items
      .map((it) => it.paketBundling?.nama || it.kategoriTiket?.nama)
      .filter(Boolean);
    const linkedTickets = ticketsByPesananId.get(p.id) || [];
    const allCheckedIn =
      linkedTickets.length > 0 &&
      linkedTickets.every((t) => String(t.status || "").toUpperCase() === "TERPAKAI");
    const firstValidTicket =
      linkedTickets.find((t) => String(t.status || "").toUpperCase() === "VALID") ||
      linkedTickets[0] ||
      null;

    return {
      id: p.nomorPesanan || `ORD-${p.id}`,
      remoteOrderId: p.id,
      isServerOrder: true,
      eventId: p.eventId != null ? `api-${p.eventId}` : "",
      remoteEventId: p.eventId ?? p.event?.id ?? null,
      eventTitle: p.event?.nama || "Acara",
      name: p.namaPembeli || p.pengguna?.nama || "Pembeli",
      email: p.emailPembeli || p.pengguna?.email || "-",
      ticketType: ticketNames.join(", ") || "Tiket",
      qty: totalQty || items.length || 1,
      total: Number(p.total || 0),
      payment: mapPaymentMethodLabel(p.pembayaran),
      orderStatus: p.status || "MENUNGGU",
      orderDate: formatShortDateId(p.dibuatPada),
      createdAt: p.dibuatPada || null,
      checkedIn: allCheckedIn,
      ticketStatus: allCheckedIn ? "sudah masuk" : "aktif",
      firstTicketCode: firstValidTicket?.kodeQr || null,
      ticketCount: linkedTickets.length,
    };
  });
}

/**
 * Agregasi penjualan harian (tiket terjual & pendapatan) dari pesanan DIBAYAR
 * untuk grafik SalesChart.
 */
export function buildDailySalesSeries(orders = []) {
  if (!Array.isArray(orders) || orders.length === 0) return [];
  const buckets = new Map();

  for (const order of orders) {
    if (String(order?.status || "").toUpperCase() !== "DIBAYAR") continue;
    const rawDate =
      order.dibuatPada ||
      order.createdAt ||
      (Array.isArray(order.pembayaran) ? order.pembayaran[0]?.dibayarPada : null);
    if (!rawDate) continue;
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) continue;

    // Kelompokkan berdasarkan tanggal kalender WIB (Asia/Jakarta)
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(parsed);
    const pick = (type) => parts.find((p) => p.type === type)?.value || "00";
    const key = `${pick("year")}-${pick("month")}-${pick("day")}`;
    const label = parsed.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
    });

    const items = Array.isArray(order.item) ? order.item : [];
    const soldUnits = items.reduce((sum, item) => {
      const bundleSize = Math.max(1, Number(item.paketBundling?.jumlah || 1));
      return sum + Number(item.jumlah || 0) * bundleSize;
    }, 0);
    const netRevenue =
      order.subtotal != null
        ? Math.max(0, Number(order.subtotal) - Number(order.potongan || 0))
        : Number(order.total || 0);

    const prev = buckets.get(key) || { key, date: label, sold: 0, revenue: 0 };
    prev.sold += soldUnits || Number(order.qty || 1);
    prev.revenue += netRevenue;
    buckets.set(key, prev);
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ date, sold, revenue }) => ({ date, sold, revenue }));
}

/**
 * Ubah data GET /api/events/[id] + kategori tiket + pesanan menjadi bentuk EventWorkspace.
 */
export function mapApiEventToWorkspaceEvent(
  apiEvent,
  { ticketCategories = [], bundles = [], orders = [] } = {}
) {
  if (!apiEvent || typeof apiEvent !== "object") return null;

  const paidOrders = (Array.isArray(orders) ? orders : []).filter(
    (o) =>
      String(o.status || "").toUpperCase() === "DIBAYAR" &&
      Number(o.eventId ?? o.event?.id) === Number(apiEvent.id)
  );

  const soldByKategoriId = new Map();
  let totalPaidRevenue = 0;
  let paidOrderUnits = 0;
  for (const order of paidOrders) {
    totalPaidRevenue +=
      order.subtotal != null
        ? Math.max(0, Number(order.subtotal) - Number(order.potongan || 0))
        : Number(order.total || 0);
    for (const item of Array.isArray(order.item) ? order.item : []) {
      const units =
        Number(item.jumlah || 0) *
        Math.max(1, Number(item.paketBundling?.jumlah || 1));
      paidOrderUnits += units;
      const kid = Number(item.kategoriTiketId ?? item.kategoriTiket?.id);
      if (!Number.isInteger(kid)) continue;
      soldByKategoriId.set(kid, (soldByKategoriId.get(kid) || 0) + units);
    }
  }

  const mappedTicketTypes = (Array.isArray(ticketCategories) ? ticketCategories : []).map(
    (kt) => {
      const sold = soldByKategoriId.get(Number(kt.id)) ?? Number(kt.terjual || 0);
      return {
        id: `kt-${kt.id}`,
        remoteId: kt.id,
        name: kt.nama || "Tiket",
        price: Number(kt.harga || 0),
        quota: Number(kt.kuota || 0),
        sold,
        admits: 1,
        saleStart: kt.penjualanMulai || "",
        saleEnd: kt.penjualanSelesai || "",
        includedItems: [],
      };
    }
  );

  const mappedBundles = (Array.isArray(bundles) ? bundles : []).map((pb) => ({
    id: `pb-${pb.id}`,
    remoteId: pb.id,
    name: `${pb.nama || "Bundling"} (${pb.jumlah || 2} tiket)`,
    price: Number(pb.harga || 0),
    quota: Number(pb.kategoriTiket?.kuota || 0),
    sold: 0,
    admits: Number(pb.jumlah || 2),
    saleStart: "",
    saleEnd: "",
    includedItems: [],
  }));

  const totalSold =
    mappedTicketTypes.length > 0
      ? mappedTicketTypes.reduce((sum, t) => sum + Number(t.sold || 0), 0)
      : paidOrderUnits;
  const totalQuota = mappedTicketTypes.reduce((sum, t) => sum + Number(t.quota || 0), 0);
  const prices = mappedTicketTypes.map((t) => Number(t.price || 0));
  const minPrice = prices.length ? Math.min(...prices) : 0;

  const rawFormat = String(apiEvent.format || "OFFLINE").toUpperCase();
  const format = ["OFFLINE", "ONLINE", "HYBRID"].includes(rawFormat)
    ? rawFormat
    : "OFFLINE";
  const timezone = String(apiEvent.timezone || "").trim() || "Asia/Jakarta";
  const capacity =
    apiEvent.capacity != null && Number(apiEvent.capacity) > 0
      ? Number(apiEvent.capacity)
      : totalQuota;

  const dailySales = buildDailySalesSeries(paidOrders);

  return {
    id: `api-${apiEvent.id}`,
    remoteId: apiEvent.id,
    isServerEvent: true,
    penyelenggaraId: apiEvent.penyelenggaraId,
    title: apiEvent.nama || "Acara tanpa judul",
    slug: buildEventSlug(apiEvent),
    poster: apiEvent.poster || "",
    hasPoster: Boolean(apiEvent.poster),
    categoryId: apiEvent.kategoriEvent?.id || apiEvent.kategoriEventId || "",
    category: apiEvent.kategoriEvent?.label || "Acara",
    subCategory: apiEvent.subKategoriEvent?.label || "",
    format,
    date: formatEventDateRange({
      startAt: apiEvent.mulaiPada,
      endAt: apiEvent.selesaiPada,
      timezone,
    }),
    startAt: apiEvent.mulaiPada || "",
    endAt: apiEvent.selesaiPada || "",
    timezone,
    venue: apiEvent.lokasi || "-",
    address: apiEvent.alamat || apiEvent.lokasi || "",
    onlineUrl:
      format === "ONLINE" || format === "HYBRID" ? apiEvent.lokasi || "" : "",
    city: apiEvent.kota || "",
    mapUrl: apiEvent.googleMapsLink || "",
    description: apiEvent.deskripsi || "",
    terms: Array.isArray(apiEvent.syaratKetentuan)
      ? apiEvent.syaratKetentuan.map((t) => String(t || "").trim()).filter(Boolean)
      : String(apiEvent.syaratKetentuan || "")
          .split(/\n+/)
          .map((t) => t.trim())
          .filter(Boolean),
    benefits: Array.isArray(apiEvent.benefit) ? apiEvent.benefit : [],
    tags: Array.isArray(apiEvent.tags) ? apiEvent.tags : [],
    ageLimit: apiEvent.batasUsia || "",
    faq: [],
    changeHistory: [],
    status: mapBackendEventStatus(apiEvent.status, apiEvent),
    price: minPrice,
    sold: totalSold,
    quota: totalQuota,
    capacity,
    revenue: totalPaidRevenue,
    balance: totalPaidRevenue,
    ticketTypes: [...mappedTicketTypes, ...mappedBundles],
    addons: [],
    dailySales,
    salesDaily: dailySales,
    createdAt: apiEvent.dibuatPada || "",
    updatedAt: apiEvent.diperbaruiPada || "",
  };
}

/**
 * Muat ringkasan lintas acara untuk Dashboard EO (Ringkasan, Transaksi, Laporan):
 * event milik EO, seluruh pesanan, seluruh tiket, dan kategori tiketnya.
 */
export async function getEoDashboardOverviewData() {
  const [eventsRes, ordersRes, ticketsRes, kategoriRes] = await Promise.allSettled([
    getMyEvents(),
    getEoOrders({ page: 1, limit: 100 }),
    getEoTickets({ page: 1, limit: 100 }),
    authFetch("/api/kategori-tiket", { cache: "no-store" }).then(async (res) => {
      if (!res.ok) return [];
      const json = await res.json().catch(() => []);
      return Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
    }),
  ]);

  if (
    eventsRes.status === "rejected" &&
    ordersRes.status === "rejected" &&
    ticketsRes.status === "rejected"
  ) {
    throw eventsRes.reason || ordersRes.reason || new Error("Gagal memuat data dashboard EO.");
  }

  const rawEvents = eventsRes.status === "fulfilled" ? eventsRes.value : [];
  const rawOrders = ordersRes.status === "fulfilled" ? ordersRes.value : [];
  const rawTickets = ticketsRes.status === "fulfilled" ? ticketsRes.value : [];
  const rawCategories = kategoriRes.status === "fulfilled" ? kategoriRes.value : [];

  const categoriesByEventId = new Map();
  for (const kt of rawCategories) {
    const eid = Number(kt?.eventId ?? kt?.event?.id);
    if (!Number.isInteger(eid)) continue;
    const list = categoriesByEventId.get(eid) || [];
    list.push(kt);
    categoriesByEventId.set(eid, list);
  }

  const events = rawEvents
    .map((ev) =>
      mapApiEventToWorkspaceEvent(ev, {
        ticketCategories: categoriesByEventId.get(Number(ev.id)) || [],
        orders: rawOrders,
      })
    )
    .filter(Boolean);

  const orderRows = mapApiPesananToEoOrderRows(rawOrders, rawTickets);
  const attendeeRows = mapApiTicketsToAttendeeRows(rawTickets);
  const dailySales = buildDailySalesSeries(rawOrders);

  return {
    events,
    orderRows,
    attendeeRows,
    dailySales,
    rawOrders,
    rawTickets,
  };
}

/**
 * Muat data lengkap 1 event server (detail event + kategori tiket + bundling)
 * untuk dibuka di EO EventWorkspace (/dashboard-eo/event/api-[id]).
 */
export async function getEoEventWorkspaceData(rawEventId, { orders = [] } = {}) {
  const numericId = extractNumericRemoteEventId(rawEventId);
  if (!numericId) return null;

  const [eventRes, ticketsRes, bundlesRes] = await Promise.all([
    authFetch(`/api/events/${encodeURIComponent(numericId)}`, { cache: "no-store" }),
    authFetch(`/api/kategori-tiket?eventId=${encodeURIComponent(numericId)}`, {
      cache: "no-store",
    }),
    authFetch(`/api/paket-bundling?eventId=${encodeURIComponent(numericId)}`, {
      cache: "no-store",
    }),
  ]);

  if (!eventRes.ok) return null;
  const apiEvent = await eventRes.json().catch(() => null);
  if (!apiEvent?.id) return null;

  const ticketsJson = ticketsRes.ok ? await ticketsRes.json().catch(() => []) : [];
  const bundlesJson = bundlesRes.ok ? await bundlesRes.json().catch(() => []) : [];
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

  return mapApiEventToWorkspaceEvent(apiEvent, {
    ticketCategories,
    bundles,
    orders,
  });
}
