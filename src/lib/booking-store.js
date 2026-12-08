/**
 * Penyimpanan pesanan sementara (UI-only).
 * Menggantikan backend sampai nanti ada API + payment gateway.
 * Semua akses localStorage hanya dipanggil dari event handler / useEffect di browser.
 */

const STORAGE_KEY = "lmi-event-orders-v1";

// Ubah ke `true` saat alur pemesanan sudah tersambung ke backend untuk mengaktifkan
// kembali batas waktu sesi 10 menit, tampilan hitung mundur, dan auto-redirect.
export const BOOKING_SESSION_ENABLED = false;
export const BOOKING_SESSION_MINUTES = 10;
export const BOOKING_SESSION_MS = BOOKING_SESSION_MINUTES * 60 * 1000;

export const EMPTY_BUYER = {
  name: "",
  phone: "",
  email: "",
  identityType: "ktp",
  identityNumber: "",
};

export const EMPTY_ATTENDEE = {
  name: "",
  phone: "",
  email: "",
  identityType: "ktp",
  identityNumber: "",
  gender: "",
};

export function makeAttendees(count) {
  return Array.from({ length: count }, () => ({ ...EMPTY_ATTENDEE }));
}

export function readOrders() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOrders(orders) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
}

export function soldTickets(slug) {
  return readOrders()
    .filter((order) => order.status === "paid" && order.eventSlug === slug)
    .reduce(
      (total, order) => total + order.qty * (order.ticketCount || 1),
      0
    );
}

export function availableTickets(event) {
  return Math.max(0, event.spotsLeft - soldTickets(event.slug));
}

export function createDraft(event, qty, ticketType, infaq = 0, infaqProgram = null) {
  const orders = readOrders().filter((order) => order.status !== "pending_payment");
  const unitPrice = ticketType.price;
  const ticketCount = ticketType.ticketCount;
  const subtotal = unitPrice * qty;
  const safeInfaq = Math.max(0, Math.round(Number(infaq) || 0));
  const draft = {
    id: `LMI-${Date.now().toString(36).toUpperCase()}`,
    eventSlug: event.slug,
    qty,
    ticketTypeId: ticketType.id,
    ticketTypeName: ticketType.name,
    ticketCount,
    unitPrice,
    subtotal,
    infaq: safeInfaq,
    infaqProgram: safeInfaq > 0 && infaqProgram ? infaqProgram : null,
    total: subtotal + safeInfaq,
    status: "pending_payment",
    buyer: { ...EMPTY_BUYER },
    attendees: makeAttendees(qty * ticketCount),
    paymentMethod: null,
    tickets: [],
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + BOOKING_SESSION_MS).toISOString(),
    paidAt: null,
  };
  writeOrders([draft, ...orders]);
  return draft;
}

export function getLatestDraft() {
  const now = Date.now();
  return readOrders().find((order) =>
    order.status === "pending_payment" &&
    (!BOOKING_SESSION_ENABLED || !order.expiresAt || new Date(order.expiresAt).getTime() > now)
  ) || null;
}

// Ambil dan hapus draft pending yang sudah melewati batas 10 menit agar UI bisa
// mengarahkan pembeli kembali ke halaman detail acara terkait.
export function consumeExpiredDraft() {
  if (!BOOKING_SESSION_ENABLED) return null;
  const now = Date.now();
  const orders = readOrders();
  const expired = orders.find(
    (order) =>
      order.status === "pending_payment" &&
      order.expiresAt &&
      new Date(order.expiresAt).getTime() <= now
  );
  if (!expired) return null;
  writeOrders(orders.filter((order) => order.id !== expired.id));
  return expired;
}

export function getOrder(id) {
  return readOrders().find((order) => order.id === id) || null;
}

export function saveAttendees(id, attendees, buyer = null) {
  let updated = null;
  const orders = readOrders().map((order) => {
    if (order.id !== id) return order;
    updated = { ...order, attendees, buyer: buyer || order.buyer || attendees[0] || null };
    return updated;
  });
  writeOrders(orders);
  return updated;
}

export function updateOrderInfaq(id, infaq = 0, infaqProgram = undefined) {
  let updated = null;
  const safeInfaq = Math.max(0, Math.round(Number(infaq) || 0));
  const orders = readOrders().map((order) => {
    if (order.id !== id) return order;
    const subtotal =
      order.subtotal ?? Number(order.unitPrice || 0) * Number(order.qty || 1);
    const resolvedProgram =
      safeInfaq <= 0
        ? null
        : infaqProgram !== undefined
          ? infaqProgram
          : order.infaqProgram || null;
    updated = {
      ...order,
      subtotal,
      infaq: safeInfaq,
      infaqProgram: resolvedProgram,
      total: subtotal + safeInfaq,
    };
    return updated;
  });
  if (updated) writeOrders(orders);
  return updated;
}

export function saveTicketHolder(id, ticketIndex, name) {
  let updated = null;
  const orders = readOrders().map((order) => {
    if (order.id !== id || order.status !== "paid") return order;
    const attendees = [...(order.attendees || [])];
    if (!attendees[ticketIndex]) attendees[ticketIndex] = { ...EMPTY_ATTENDEE };
    attendees[ticketIndex] = { ...attendees[ticketIndex], name: String(name || "").trim() };
    updated = { ...order, attendees };
    return updated;
  });
  if (updated) writeOrders(orders);
  return updated;
}

export function completeOrder(id, buyer, paymentMethod, attendees) {
  let completed = null;
  const orders = readOrders().map((order) => {
    if (order.id !== id) return order;
    completed = {
      ...order,
      status: "paid",
      buyer,
      attendees: attendees && attendees.length ? attendees : [buyer],
      paymentMethod,
      paidAt: new Date().toISOString(),
      tickets: Array.from(
        { length: order.qty * (order.ticketCount || 1) },
        (_, index) => `${order.id}-${index + 1}`
      ),
    };
    return completed;
  });
  writeOrders(orders);
  return completed;
}

export function cancelOrder(id) {
  writeOrders(readOrders().filter((order) => order.id !== id));
}
