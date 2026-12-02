import { resolveLandingEventBySlug } from "@/lib/public-event-store";
import { readOrders } from "@/lib/booking-store";
import { authFetch, getToken } from "@/lib/authClient";

export function getBuyerOrders(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized || typeof window === "undefined") return [];
  const stored = readOrders()
    .filter((order) => order.buyer?.email?.trim().toLowerCase() === normalized)
    .map((order) => ({ ...order, event: order.event || resolveLandingEventBySlug(order.eventSlug) }));
  const orders = stored.length || normalized !== "user@lmi.id" ? stored : getExampleOrders();
  return orders
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function getExampleOrders() {
  const now = new Date();
  const eventDate = new Date(now);
  eventDate.setDate(eventDate.getDate() + 3);
  eventDate.setHours(19, 0, 0, 0);
  const event = {
    slug: "jakarta-indie-music-vibes-2026",
    title: "Jakarta Indie Music Vibes",
    venue: "M Bloc Space, Jakarta Selatan",
    startAt: eventDate.toISOString(),
    timezone: "Asia/Jakarta",
    time: new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(eventDate) + " WIB",
    status: "PUBLISHED",
  };
  const createdAt = new Date(now.getTime() - 86400000).toISOString();
  const ticketIds = ["contoh-tiket-1", "contoh-tiket-2", "contoh-tiket-3", "contoh-tiket-4"];
  return [
    {
      id: "CONTOH-BERHASIL-001", number: "CONTOH-BERHASIL-001", eventSlug: event.slug, event,
      status: "paid", createdAt, total: 600000, subtotal: 600000, serviceFee: 0, discount: 0,
      qty: 1, ticketCount: 4, ticketTypeId: "bundling-4", ticketTypeName: "Paket 4 Orang", bundleName: "Paket 4 Orang",
      tickets: ticketIds.map((_, index) => `DEMO-QR-${index + 1}-LMI`), ticketIds,
      ticketStatuses: ["Sudah dipakai", "Aktif", "Aktif", "Aktif"],
      attendees: ticketIds.map((ticketId, index) => ({ name: index === 0 ? "Dina Contoh" : `Pemegang ${index + 1}`, ticketId })),
      paymentMethod: "Virtual account", payment: { metode: "Virtual account", referensiGateway: "VA-CONTOH-123456" },
    },
    {
      id: "CONTOH-MENUNGGU-002", number: "CONTOH-MENUNGGU-002", eventSlug: event.slug, event,
      status: "pending_payment", createdAt, total: 150000, subtotal: 150000, serviceFee: 0, discount: 0,
      qty: 1, ticketCount: 1, ticketTypeId: "reguler", ticketTypeName: "Tiket Reguler", tickets: [], ticketIds: [],
      expiresAt: new Date(now.getTime() + 20 * 60000).toISOString(), paymentMethod: "Virtual account",
      payment: { metode: "VA", referensiGateway: "VA-CONTOH-654321" },
    },
    {
      id: "CONTOH-KEDALUWARSA-003", number: "CONTOH-KEDALUWARSA-003", eventSlug: event.slug, event,
      status: "expired", createdAt, total: 150000, subtotal: 150000, serviceFee: 0, discount: 0,
      qty: 1, ticketCount: 1, ticketTypeId: "reguler", ticketTypeName: "Tiket Reguler", tickets: [], ticketIds: [],
      expiresAt: new Date(now.getTime() - 3600000).toISOString(), paymentMethod: "Virtual account",
    },
  ];
}

const PAYMENT_LABELS = {
  VA: "Virtual account",
  QRIS: "QRIS",
  EWALLET: "E-wallet",
  KARTU_KREDIT: "Kartu kredit",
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

export async function loadBuyerOrders(email) {
  if (!getToken()) return getBuyerOrders(email);
  const response = await authFetch("/api/dashboard-user", { cache: "no-store" });
  if (!response.ok) throw new Error("Pesanan belum dapat dimuat.");
  const data = await response.json();
  const serverOffsetMs = new Date(data.serverTime).getTime() - Date.now();
  return (data.orders || []).map((order) => {
    const tickets = order.items.flatMap((item) => item.tickets);
    const qty = order.items.reduce((total, item) => total + item.quantity * item.bundleQuantity, 0);
    const event = order.event ? {
      ...order.event,
      title: order.event.nama,
      venue: order.event.lokasi,
      startAt: order.event.mulaiPada,
      slug: order.event.slug,
      timezone: order.event.timezone,
      time: formatEventTime(order.event.mulaiPada, order.event.timezone || "Asia/Jakarta"),
    } : null;
    return {
      ...order,
      status: order.status,
      qty,
      ticketTypeName: order.items.map((item) => item.bundleName || item.ticketType).join(", "),
      bundleName: order.items.find((item) => item.bundleName)?.bundleName || null,
      tickets: tickets.map((ticket) => ticket.code),
      ticketIds: tickets.map((ticket) => ticket.id),
      ticketStatuses: tickets.map((ticket) => {
        if (order.refundStatus === "DISETUJUI") return "Di-refund";
        if (ticket.status === "TERPAKAI") return "Sudah dipakai";
        if (ticket.status === "DIBATALKAN") return "Dibatalkan";
        if (event?.status === "ENDED") return "Kedaluwarsa";
        return "Aktif";
      }),
      attendees: tickets.map((ticket) => ({ name: ticket.holder || "", ticketStatus: ticket.status, ticketId: ticket.id })),
      paymentMethod: formatPaymentMethod(order.payment?.metode),
      event,
      createdAt: order.createdAt,
      serverOffsetMs,
    };
  });
}

export function getOrderStatus(order, now = Date.now()) {
  const serverNow = now + Number(order.serverOffsetMs || 0);
  if (order.refundStatus) {
    return ({
      DIAJUKAN: "Refund",
      DIPROSES: "Refund",
      DISETUJUI: "Refund",
      DITOLAK: "Berhasil",
    })[order.refundStatus] || "Refund";
  }
  if (order.status === "MENUNGGU") return order.expiresAt && new Date(order.expiresAt).getTime() <= serverNow ? "Kedaluwarsa" : "Menunggu pembayaran";
  if (order.status === "DIBAYAR") return "Berhasil";
  if (order.status === "KEDALUWARSA") return "Kedaluwarsa";
  if (order.status === "DIBATALKAN") return "Dibatalkan";
  if (order.status === "paid") return "Berhasil";
  if (order.status === "cancelled") return "Dibatalkan";
  if (order.status === "expired") return "Kedaluwarsa";
  if (order.status === "pending_payment" && order.expiresAt && new Date(order.expiresAt).getTime() <= serverNow) return "Kedaluwarsa";
  if (order.status === "pending_payment") return "Menunggu pembayaran";
  return "Diproses";
}

export function formatEventDate(event) {
  if (!event) return "Jadwal belum tersedia";
  if (event.startAt) return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: event.timezone || "Asia/Jakarta" }).format(new Date(event.startAt));
  return [event.day, event.month, event.year].filter(Boolean).join(" ");
}

export function getEventStartDate(event) {
  if (!event) return null;
  if (event.startAt) {
    const parsed = new Date(event.startAt);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const month = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"].indexOf(event.month);
  if (month < 0) return null;
  const parsed = new Date(Number(event.year), month, Number(event.day));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
