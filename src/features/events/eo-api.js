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

/* --------------------- Kode Promo EO (/api/kode-promo) -------------------- */

export function mapApiPromoCode(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kuota = Number(raw.kuota || 0);
  const jumlahDipakai = Number(raw.jumlahDipakai || 0);
  const jenisPotongan = String(raw.jenisPotongan || "NOMINAL").toUpperCase();
  const nilaiPotongan = Number(raw.nilaiPotongan || 0);

  return {
    id: raw.id,
    eventId: raw.eventId ?? raw.event?.id ?? null,
    eventName: raw.event?.nama || "Acara",
    eventStatus: raw.event?.status || "",
    kode: String(raw.kode || "").trim(),
    jenisPotongan,
    nilaiPotongan,
    discountLabel:
      jenisPotongan === "PERSEN"
        ? `${nilaiPotongan}%`
        : `Rp ${Math.round(nilaiPotongan).toLocaleString("id-ID")}`,
    kuota,
    jumlahDipakai,
    sisaKuota: Math.max(0, kuota - jumlahDipakai),
    berlakuDari: raw.berlakuDari || null,
    berlakuSampai: raw.berlakuSampai || null,
    aktif: Boolean(raw.aktif),
  };
}

export async function getEoPromoCodes({ eventId = null, ownedEventIds = null } = {}) {
  const qs = eventId != null ? `?eventId=${encodeURIComponent(eventId)}` : "";
  const res = await authFetch(`/api/kode-promo${qs}`, { cache: "no-store" });
  const json = await res.json().catch(() => []);
  if (!res.ok) {
    throw new Error(json?.error || "Gagal mengambil daftar kode promo.");
  }
  const rawList = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];

  const mapped = rawList.map(mapApiPromoCode).filter(Boolean);
  if (Array.isArray(ownedEventIds)) {
    const allowed = new Set(ownedEventIds.map((id) => Number(id)));
    return mapped.filter((item) => allowed.has(Number(item.eventId)));
  }
  return mapped;
}

export async function createEoPromoCode(payload) {
  const res = await authFetch("/api/kode-promo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || "Gagal membuat kode promo.");
    err.status = res.status;
    throw err;
  }
  return mapApiPromoCode(json?.data || json);
}

export async function updateEoPromoCode(id, payload) {
  const res = await authFetch(`/api/kode-promo/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || "Gagal memperbarui kode promo.");
    err.status = res.status;
    throw err;
  }
  return mapApiPromoCode(json?.data || json);
}

export async function deleteEoPromoCode(id) {
  const res = await authFetch(`/api/kode-promo/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || "Gagal menghapus kode promo.");
    err.status = res.status;
    throw err;
  }
  return json;
}

/* ------------------ Penarikan Dana EO (/api/penarikan-dana) --------------- */

export function mapApiPayoutRow(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: raw.id,
    code: `WD-${String(raw.id ?? "").padStart(4, "0")}`,
    penyelenggaraId: raw.penyelenggaraId ?? null,
    jumlah: Number(raw.jumlah || 0),
    namaBank: raw.namaBank || "-",
    nomorRekening: raw.nomorRekening || "",
    namaPemilikRekening: raw.namaPemilikRekening || "-",
    status: String(raw.status || "MENUNGGU").toUpperCase(),
    catatan: raw.catatan || "",
    diajukanPada: raw.diajukanPada || null,
    diajukanLabel: formatShortDateId(raw.diajukanPada),
    diprosesPada: raw.diprosesPada || null,
    diprosesLabel: raw.diprosesPada ? formatShortDateId(raw.diprosesPada) : "-",
  };
}

export function computeEoFinanceSummary({
  orders = [],
  payouts = [],
  platformFees = [],
} = {}) {
  let grossEventRevenue = 0;
  let totalDonasi = 0;
  let paidOrderCount = 0;

  for (const order of Array.isArray(orders) ? orders : []) {
    if (String(order?.status || "").toUpperCase() !== "DIBAYAR") continue;
    paidOrderCount += 1;
    const total = Number(order?.total || 0);
    const donasi = Number(order?.donasi || 0);
    grossEventRevenue += Math.max(0, total - donasi);
    totalDonasi += Math.max(0, donasi);
  }

  let withdrawnAmount = 0;
  let pendingAmount = 0;
  for (const payout of Array.isArray(payouts) ? payouts : []) {
    const status = String(payout?.status || "").toUpperCase();
    const amount = Number(payout?.jumlah || 0);
    if (status === "DICAIRKAN") withdrawnAmount += amount;
    else if (status === "MENUNGGU" || status === "DISETUJUI") pendingAmount += amount;
  }

  // Selaras dengan hitungBiayaAdmin di server: jumlahkan biaya platform aktif.
  const activeFees = (Array.isArray(platformFees) ? platformFees : []).filter(
    (fee) => fee && fee.aktif !== false
  );
  const platformFeeTotal = activeFees.reduce((sum, fee) => {
    const nominal = Number(fee?.nilaiBiaya ?? fee?.nominal ?? 0);
    return sum + (Number.isFinite(nominal) ? Math.max(0, nominal) : 0);
  }, 0);

  const availableBalance = Math.max(
    0,
    Math.round((grossEventRevenue - withdrawnAmount - pendingAmount - platformFeeTotal) * 100) / 100
  );

  return {
    grossEventRevenue,
    totalDonasi,
    paidOrderCount,
    withdrawnAmount,
    pendingAmount,
    platformFeeTotal,
    availableBalance,
    activeFees,
  };
}

export async function getEoPayouts() {
  const res = await authFetch("/api/penarikan-dana", { cache: "no-store" });
  const json = await res.json().catch(() => []);
  if (!res.ok) {
    throw new Error(json?.error || "Gagal mengambil riwayat penarikan dana.");
  }
  const rawList = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];
  return rawList.map(mapApiPayoutRow).filter(Boolean);
}

export async function createEoPayout({ jumlah }) {
  const res = await authFetch("/api/penarikan-dana", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jumlah: Number(jumlah) }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || "Gagal mengajukan penarikan dana.");
    err.status = res.status;
    throw err;
  }
  return mapApiPayoutRow(json?.data || json);
}

export async function getActivePlatformFees() {
  const res = await authFetch("/api/biaya-platform", { cache: "no-store" });
  if (!res.ok) return [];
  const json = await res.json().catch(() => []);
  const rawList = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];
  return rawList.filter((item) => item && item.aktif !== false);
}

/* -------------- Riwayat Validasi Tiket (/api/validasi-tiket) -------------- */

function formatDateTimeWibShort(iso) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${formatted.replace(".", ":")} WIB`;
}

export function mapApiValidationLogRow(raw) {
  if (!raw || typeof raw !== "object") return null;
  const tiket = raw.tiket || {};
  const item = tiket.itemPesanan || {};
  const pesanan = item.pesanan || {};
  const event = pesanan.event || {};

  return {
    id: raw.id,
    tiketId: raw.tiketId ?? tiket.id ?? null,
    kodeQr: tiket.kodeQr || "-",
    namaPemegang: tiket.namaPemegang || "Peserta",
    kategoriTiket: item.kategoriTiket?.nama || "Tiket",
    nomorPesanan: pesanan.nomorPesanan || "-",
    eventId: event.id ?? null,
    eventName: event.nama || "Acara",
    metode: String(raw.metode || "OTOMATIS").toUpperCase(),
    hasil: String(raw.hasil || "BERHASIL").toUpperCase(),
    dipindaiPada: raw.dipindaiPada || null,
    dipindaiLabel: formatDateTimeWibShort(raw.dipindaiPada),
    pemindaiNama: raw.pemindai?.nama || "Panitia",
  };
}

export async function getEoTicketValidationLogs({
  eventId = null,
  hasil = "",
  page = 1,
  limit = 100,
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  if (eventId != null) params.set("eventId", String(eventId));
  if (hasil) params.set("hasil", String(hasil).toUpperCase());

  const res = await authFetch(`/api/validasi-tiket?${params.toString()}`, {
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || "Gagal mengambil riwayat validasi tiket.");
  }
  const rows = Array.isArray(json?.data) ? json.data : [];
  return {
    data: rows.map(mapApiValidationLogRow).filter(Boolean),
    meta: json?.meta || { page, limit, total: rows.length, totalPages: 1 },
  };
}
