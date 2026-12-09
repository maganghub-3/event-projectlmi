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

/**
 * Rekap otomatis jumlah varian merchandise termasuk (mis. ukuran jersey/kaos)
 * dari daftar pesanan lunas untuk kebutuhan produksi/konveksi EO.
 */
export function summarizeMerchandiseVariants(ticketTypes = [], paidOrders = []) {
  const catalogMap = new Map();

  for (const ticket of ticketTypes || []) {
    for (const item of ticket.includedItems || []) {
      if (!item?.id) continue;
      if (!catalogMap.has(item.id)) {
        catalogMap.set(item.id, {
          id: item.id,
          name: item.name || "Merchandise",
          variantLabel: item.variantLabel || "Varian",
          countsMap: new Map(
            (item.variants || []).map((variant) => [String(variant), 0])
          ),
          totalOrdered: 0,
        });
      } else {
        const entry = catalogMap.get(item.id);
        for (const variant of item.variants || []) {
          const key = String(variant);
          if (!entry.countsMap.has(key)) entry.countsMap.set(key, 0);
        }
      }
    }
  }

  for (const order of paidOrders || []) {
    if (order?.status !== "paid") continue;
    for (const item of order.includedItems || []) {
      if (!item?.id || catalogMap.has(item.id)) continue;
      catalogMap.set(item.id, {
        id: item.id,
        name: item.name || "Merchandise",
        variantLabel: item.variantLabel || "Varian",
        countsMap: new Map(
          (item.variants || []).map((variant) => [String(variant), 0])
        ),
        totalOrdered: 0,
      });
    }
    for (const person of order.attendees || []) {
      const choices = person?.merchChoices || {};
      for (const [itemId, variant] of Object.entries(choices)) {
        const cleanVariant = String(variant || "").trim();
        if (!cleanVariant) continue;
        const entry = catalogMap.get(itemId);
        if (!entry) continue;
        entry.countsMap.set(
          cleanVariant,
          (entry.countsMap.get(cleanVariant) || 0) + 1
        );
        entry.totalOrdered += 1;
      }
    }
  }

  return [...catalogMap.values()].map((entry) => ({
    id: entry.id,
    name: entry.name,
    variantLabel: entry.variantLabel,
    totalOrdered: entry.totalOrdered,
    counts: [...entry.countsMap.entries()].map(([variant, count]) => ({
      variant,
      count,
    })),
  }));
}

/**
 * Rekap penjualan merchandise add-on berbayar dari pesanan berstatus lunas (`paid`).
 */
export function summarizeAddonSales(addons = [], paidOrders = []) {
  const catalogMap = new Map();

  for (const addon of addons || []) {
    if (!addon?.id) continue;
    catalogMap.set(addon.id, {
      id: addon.id,
      name: addon.name || "Merchandise",
      price: Number(addon.price || 0),
      quota: Number(addon.quota || 0),
      pickupMode: addon.pickupMode === "DELIVERY" ? "DELIVERY" : "VENUE",
      variantLabel: addon.variantLabel || "",
      soldQty: 0,
      revenue: 0,
      variantMap: new Map(
        (addon.variants || []).map((variant) => [String(variant), 0])
      ),
    });
  }

  for (const order of paidOrders || []) {
    if (order?.status !== "paid") continue;
    for (const item of order.addons || []) {
      const id = item?.addonId || item?.id;
      const qty = Math.max(0, Math.round(Number(item?.qty || 0)));
      if (!id || qty <= 0) continue;
      if (!catalogMap.has(id)) {
        catalogMap.set(id, {
          id,
          name: item.name || "Merchandise",
          price: Number(item.price || 0),
          quota: 0,
          pickupMode: item.pickupMode === "DELIVERY" ? "DELIVERY" : "VENUE",
          variantLabel: item.variantLabel || "",
          soldQty: 0,
          revenue: 0,
          variantMap: new Map(),
        });
      }
      const entry = catalogMap.get(id);
      entry.soldQty += qty;
      entry.revenue += qty * Number(item.price ?? entry.price ?? 0);
      const variant = String(item.variant || "").trim();
      if (variant) {
        entry.variantMap.set(variant, (entry.variantMap.get(variant) || 0) + qty);
      }
    }
  }

  return [...catalogMap.values()].map((entry) => ({
    id: entry.id,
    name: entry.name,
    price: entry.price,
    quota: entry.quota,
    remaining: entry.quota > 0 ? Math.max(0, entry.quota - entry.soldQty) : null,
    pickupMode: entry.pickupMode,
    variantLabel: entry.variantLabel,
    soldQty: entry.soldQty,
    revenue: entry.revenue,
    variants: [...entry.variantMap.entries()].map(([variant, count]) => ({
      variant,
      count,
    })),
  }));
}
