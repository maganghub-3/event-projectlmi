// Helper murni untuk harga bertahap, paket bundling, dan penerbitan e-ticket.
// Tidak bergantung pada framework agar bisa diuji langsung dengan node --test.

export function normalizeAdmits(admits) {
  const value = Number(admits || 1);
  return Number.isFinite(value) ? Math.min(50, Math.max(1, Math.round(value))) : 1;
}

export function quotaInPeople(ticket) {
  return Number(ticket.quota || 0) * normalizeAdmits(ticket.admits);
}

export function pricePerPerson(ticket) {
  return Number(ticket.price || 0) / normalizeAdmits(ticket.admits);
}

export function percentSaving(ticket, baselineUnitPrice) {
  const baseline = Number(baselineUnitPrice || 0);
  if (baseline <= 0 || normalizeAdmits(ticket.admits) <= 1) return 0;
  const perPerson = pricePerPerson(ticket);
  return Math.round(((baseline - perPerson) / baseline) * 100);
}

function toDate(value, endOfDay = false) {
  if (!value) return null;
  const string = String(value);
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(string) && endOfDay
    ? `${string}T23:59:59.999Z`
    : string.includes("T")
      ? string
      : `${string}T00:00:00.000Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function ticketStatus(ticket, now = new Date()) {
  if (ticket.paused) return "Dijeda";
  if (Number(ticket.sold || 0) >= Number(ticket.quota || 0)) return "Habis";
  const current = new Date(now);
  const start = toDate(ticket.saleStart);
  const end = toDate(ticket.saleEnd, true);
  if (start && current < start) return "Belum mulai";
  if (end && current > end) return "Berakhir";
  return "Sedang dijual";
}

/**
 * Tiket yang boleh dibeli pada waktu `now`:
 * - sedang dijual dan belum habis
 * - maksimal satu tahap aktif per stageGroup
 * - semua paket aktif (admits > 1) tetap ikut
 */
export function getSellableTickets(event, now = new Date()) {
  const active = (event?.tickets || [])
    .filter((ticket) => ticketStatus(ticket, now) === "Sedang dijual")
    .slice()
    .sort((a, b) => String(a.saleStart || "").localeCompare(String(b.saleStart || "")));

  const chosenSeries = new Set();
  return active.filter((ticket) => {
    if (normalizeAdmits(ticket.admits) > 1) return true;
    const series = String(ticket.stageGroup || "");
    if (!series) return true;
    if (chosenSeries.has(series)) return false;
    chosenSeries.add(series);
    return true;
  });
}

/**
 * Menerbitkan satu e-ticket per orang. q paket dengan admits a -> q × a tiket.
 * TODO: simpan hasil ke tabel Tiket/QR saat backend tersedia.
 */
export function issueTickets(orderItem, now = new Date()) {
  const admits = normalizeAdmits(orderItem?.admits);
  const quantity = Math.max(1, Math.round(Number(orderItem?.quantity || 1)));
  const orderId = String(orderItem?.orderId || "ORD").replace(/[^a-zA-Z0-9-]/g, "") || "ORD";
  const total = quantity * admits;
  const mintedAt = new Date(now).toISOString();

  return Array.from({ length: total }, (_, index) => {
    const random =
      typeof globalThis.crypto?.randomUUID === "function"
        ? globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 10)
        : Math.random().toString(36).slice(2, 12);
    return {
      code: `${orderId}-${String(index + 1).padStart(3, "0")}-${random}`,
      orderItemId: orderItem?.id || orderId,
      orderId,
      packageIndex: Math.floor(index / admits) + 1,
      personIndex: (index % admits) + 1,
      admits,
      status: "VALID",
      issuedAt: mintedAt,
    };
  });
}

// Jumlah kursi yang dipakai pesanan: q × a, bukan sekadar q.
export function orderCapacity(quantity, admits) {
  return Math.max(1, Math.round(Number(quantity || 1))) * normalizeAdmits(admits);
}

// Pendapatan paket dibagi rata per e-ticket untuk kebutuhan laporan.
export function revenuePerETicket(totalRevenue, issuedCount) {
  const count = Math.max(1, Number(issuedCount || 1));
  return Math.round(Number(totalRevenue || 0) / count);
}
