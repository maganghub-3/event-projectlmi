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
  merchChoices: {},
  customAnswers: {},
};

export function makeAttendees(count) {
  return Array.from({ length: count }, () => ({
    ...EMPTY_ATTENDEE,
    merchChoices: {},
    customAnswers: {},
  }));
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

export function soldAddonsCount(slug, addonId) {
  if (!slug || !addonId) return 0;
  return readOrders()
    .filter((order) => order.status === "paid" && order.eventSlug === slug)
    .reduce((total, order) => {
      const matched = (order.addons || []).filter(
        (item) => (item.addonId || item.id) === addonId
      );
      return (
        total +
        matched.reduce((sum, item) => sum + Math.max(0, Number(item.qty || 0)), 0)
      );
    }, 0);
}

export function createDraft(
  event,
  qty,
  ticketType,
  infaq = 0,
  infaqProgram = null,
  selectedAddons = []
) {
  const orders = readOrders().filter((order) => order.status !== "pending_payment");
  const isMerchOnly = !ticketType || Number(qty || 0) <= 0;
  const safeQty = isMerchOnly ? 0 : Math.max(1, Math.round(Number(qty || 1)));
  const unitPrice = isMerchOnly ? 0 : Number(ticketType.price || 0);
  const ticketCount = isMerchOnly ? 0 : Number(ticketType.ticketCount || 1);
  const subtotal = unitPrice * safeQty;
  const cleanAddons = Array.isArray(selectedAddons)
    ? selectedAddons
        .filter((item) => item && Number(item.qty || 0) > 0)
        .map((item) => ({
          addonId: item.addonId || item.id,
          name: item.name || "Merchandise",
          variantLabel: item.variantLabel || "",
          variant: item.variant || "",
          price: Math.max(0, Math.round(Number(item.price || 0))),
          qty: Math.max(1, Math.round(Number(item.qty || 1))),
          pickupMode: item.pickupMode === "DELIVERY" ? "DELIVERY" : "VENUE",
        }))
    : [];
  const addonsSubtotal = cleanAddons.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );
  const safeInfaq = Math.max(0, Math.round(Number(infaq) || 0));
  const parsedEventId = Number(event?.id);
  const parsedKategoriId = Number(
    ticketType?.kategoriTiketId ??
      (typeof ticketType?.id === "string" && ticketType.id.startsWith("kt-")
        ? ticketType.id.slice(3)
        : NaN)
  );
  const parsedBundlingId = Number(
    ticketType?.paketBundlingId ??
      (typeof ticketType?.id === "string" && ticketType.id.startsWith("pb-")
        ? ticketType.id.slice(3)
        : NaN)
  );
  const draft = {
    id: `LMI-${Date.now().toString(36).toUpperCase()}`,
    eventId: Number.isInteger(parsedEventId) && parsedEventId > 0 ? parsedEventId : null,
    eventSlug: event.slug,
    qty: safeQty,
    ticketTypeId: isMerchOnly ? null : ticketType.id,
    kategoriTiketId:
      !isMerchOnly && Number.isInteger(parsedKategoriId) && parsedKategoriId > 0
        ? parsedKategoriId
        : null,
    paketBundlingId:
      !isMerchOnly && Number.isInteger(parsedBundlingId) && parsedBundlingId > 0
        ? parsedBundlingId
        : null,
    ticketTypeName: isMerchOnly ? "Merchandise Saja" : ticketType.name,
    ticketCount,
    includedItems:
      !isMerchOnly && Array.isArray(ticketType.includedItems)
        ? ticketType.includedItems
        : [],
    attendeeFields:
      !isMerchOnly && Array.isArray(ticketType.attendeeFields)
        ? ticketType.attendeeFields
        : [],
    addons: cleanAddons,
    addonsSubtotal,
    unitPrice,
    subtotal,
    promoCode: "",
    promoDiscount: 0,
    infaq: safeInfaq,
    infaqProgram: safeInfaq > 0 && infaqProgram ? infaqProgram : null,
    total: subtotal + addonsSubtotal + safeInfaq,
    status: "pending_payment",
    buyer: { ...EMPTY_BUYER },
    attendees: makeAttendees(safeQty * ticketCount),
    paymentMethod: null,
    tickets: [],
    merchCode: null,
    checkedInTickets: {},
    redeemedTickets: {},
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
    const addonsSubtotal =
      order.addonsSubtotal ??
      (order.addons || []).reduce(
        (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
        0
      );
    const discount = Math.max(0, Math.round(Number(order.promoDiscount || 0)));
    const resolvedProgram =
      safeInfaq <= 0
        ? null
        : infaqProgram !== undefined
          ? infaqProgram
          : order.infaqProgram || null;
    updated = {
      ...order,
      subtotal,
      addonsSubtotal,
      infaq: safeInfaq,
      infaqProgram: resolvedProgram,
      total: Math.max(0, subtotal - discount + addonsSubtotal + safeInfaq),
    };
    return updated;
  });
  if (updated) writeOrders(orders);
  return updated;
}

export function updateOrderPromo(id, { promoCode = "", discount = 0 } = {}) {
  let updated = null;
  const cleanCode = String(promoCode || "").trim();
  const safeDiscount = cleanCode
    ? Math.max(0, Math.round(Number(discount) || 0))
    : 0;
  const orders = readOrders().map((order) => {
    if (order.id !== id) return order;
    const subtotal =
      order.subtotal ?? Number(order.unitPrice || 0) * Number(order.qty || 1);
    const addonsSubtotal =
      order.addonsSubtotal ??
      (order.addons || []).reduce(
        (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
        0
      );
    const infaq = Math.max(0, Math.round(Number(order.infaq || 0)));
    updated = {
      ...order,
      promoCode: cleanCode,
      promoDiscount: safeDiscount,
      total: Math.max(0, subtotal - safeDiscount + addonsSubtotal + infaq),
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
    const issuedCount = Math.max(0, Number(order.qty || 0)) * Number(order.ticketCount || 1);
    const hasAddons = Array.isArray(order.addons) && order.addons.length > 0;
    completed = {
      ...order,
      status: "paid",
      buyer,
      attendees:
        issuedCount === 0
          ? []
          : attendees && attendees.length
            ? attendees
            : [buyer],
      paymentMethod,
      paidAt: new Date().toISOString(),
      tickets: Array.from(
        { length: issuedCount },
        (_, index) => `${order.id}-${index + 1}`
      ),
      merchCode: hasAddons ? `${order.id}-MERCH` : null,
    };
    return completed;
  });
  writeOrders(orders);
  return completed;
}

export function setOrderTicketCheckIn(orderId, ticketCode, checkedIn) {
  let updated = null;
  const orders = readOrders().map((order) => {
    if (order.id !== orderId || order.status !== "paid") return order;
    const nextMap = { ...(order.checkedInTickets || {}) };
    if (checkedIn) {
      nextMap[ticketCode] = new Date().toISOString();
    } else {
      delete nextMap[ticketCode];
    }
    updated = { ...order, checkedInTickets: nextMap };
    return updated;
  });
  if (updated) writeOrders(orders);
  return updated;
}

export function setOrderTicketMerchRedeemed(orderId, ticketCode, redeemed) {
  let updated = null;
  const orders = readOrders().map((order) => {
    if (order.id !== orderId || order.status !== "paid") return order;
    const nextMap = { ...(order.redeemedTickets || {}) };
    if (redeemed) {
      nextMap[ticketCode] = new Date().toISOString();
    } else {
      delete nextMap[ticketCode];
    }
    updated = { ...order, redeemedTickets: nextMap };
    return updated;
  });
  if (updated) writeOrders(orders);
  return updated;
}

export function cancelOrder(id) {
  writeOrders(readOrders().filter((order) => order.id !== id));
}
