import { authFetch } from "../../lib/authClient.js";

function formatDateTimeWib(iso) {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function maskAccountNumber(raw = "") {
  const digits = String(raw || "").replace(/\s+/g, "");
  if (!digits) return "-";
  if (digits.length <= 4) return digits;
  return `•••• ${digits.slice(-4)}`;
}

export function normalizePaymentMethodCode(pembayaran) {
  const pay = Array.isArray(pembayaran) ? pembayaran[0] : pembayaran;
  return String(pay?.metode || "").toUpperCase() || "LAINNYA";
}

export function formatPaymentMethodLabel(code) {
  const upper = String(code || "").toUpperCase();
  if (upper === "QRIS") return "QRIS";
  if (upper === "VA") return "Virtual Account";
  if (upper === "EWALLET") return "E-Wallet";
  if (upper === "KARTU_KREDIT") return "Kartu Kredit";
  if (upper === "TUNAI") return "Tunai";
  return upper || "-";
}

/**
 * Ubah data GET /api/pesanan menjadi baris transaksi untuk Super Admin.
 */
export function mapApiPesananToAdminTransactions(
  pesananList = [],
  { organizerByEventId = new Map() } = {}
) {
  if (!Array.isArray(pesananList)) return [];

  return pesananList.map((p) => {
    const items = Array.isArray(p.item) ? p.item : [];
    const ticketsCount = items.reduce((sum, item) => {
      const units = Math.max(1, Number(item?.paketBundling?.jumlah || 1));
      return sum + Number(item?.jumlah || 0) * units;
    }, 0);
    const eventId = Number(p.eventId ?? p.event?.id);
    const organizer =
      organizerByEventId.get(eventId) ||
      p.event?.penyelenggara?.nama ||
      "Penyelenggara";

    const subtotal = Number(p.subtotal || 0);
    const discount = Number(p.potongan || 0);
    const netTicketAmount = Math.max(0, subtotal - discount);
    const platformFee = Number(p.biayaAdmin || 0);
    const infaq = Number(p.donasi || 0);
    const total = Number(p.total || 0);
    const paymentMethod = normalizePaymentMethodCode(p.pembayaran);

    return {
      id: p.nomorPesanan || `ORD-${p.id}`,
      rawId: p.id,
      date: formatDateTimeWib(p.dibuatPada),
      createdAt: p.dibuatPada || null,
      buyer: p.namaPembeli || p.pengguna?.nama || "Pembeli",
      email: p.emailPembeli || p.pengguna?.email || "-",
      phone: p.teleponPembeli || "-",
      eventId: Number.isInteger(eventId) ? eventId : null,
      event: p.event?.nama || "Acara",
      organizer,
      ticketsCount: ticketsCount || items.length || 1,
      subtotal,
      discount,
      netTicketAmount,
      platformFee,
      infaq,
      total,
      paymentMethod,
      paymentMethodLabel: formatPaymentMethodLabel(paymentMethod),
      status: String(p.status || "MENUNGGU").toUpperCase(),
    };
  });
}

/**
 * Ubah data GET /api/tiket menjadi baris tiket untuk tab E-Ticket Super Admin.
 */
export function mapApiTicketsToAdminRows(
  tickets = [],
  { organizerByEventId = new Map() } = {}
) {
  if (!Array.isArray(tickets)) return [];
  return tickets
    .filter((t) => t && t.kodeQr)
    .map((t) => {
      const item = t.itemPesanan || {};
      const pesanan = item.pesanan || {};
      const event = pesanan.event || {};
      const eventId = Number(event.id ?? pesanan.eventId);

      return {
        id: t.id,
        code: t.kodeQr,
        orderCode: pesanan.nomorPesanan || (pesanan.id ? `ORD-${pesanan.id}` : "-"),
        holderName: t.namaPemegang || pesanan.namaPembeli || pesanan.pengguna?.nama || "Peserta",
        buyerEmail: pesanan.emailPembeli || pesanan.pengguna?.email || "-",
        eventTitle: event.nama || "Acara",
        organizer: organizerByEventId.get(eventId) || "Penyelenggara",
        ticketType: item.paketBundling?.nama || item.kategoriTiket?.nama || "Tiket",
        status: String(t.status || "VALID").toUpperCase(),
        issuedAt: formatDateTimeWib(t.dibuatPada || pesanan.dibuatPada),
      };
    });
}

/**
 * Agregasi GMV, biaya platform riil, tiket terjual, dan infaq per event dari transaksi DIBAYAR.
 */
export function aggregateAdminFinanceByEvent(transactions = [], allEvents = [], organizerById = new Map()) {
  const byEvent = new Map();

  for (const ev of Array.isArray(allEvents) ? allEvents : []) {
    if (!ev?.id || ev.status === "DIHAPUS") continue;
    const eid = Number(ev.id);
    byEvent.set(eid, {
      id: eid,
      title: ev.nama || "Acara",
      organizerName: organizerById.get(Number(ev.penyelenggaraId)) || "Penyelenggara",
      sold: 0,
      revenue: 0,
      platformFee: 0,
      infaqCollected: 0,
      paidOrdersCount: 0,
    });
  }

  for (const tx of Array.isArray(transactions) ? transactions : []) {
    if (tx.status !== "DIBAYAR") continue;
    const eid = Number(tx.eventId);
    if (!Number.isInteger(eid)) continue;

    const existing = byEvent.get(eid) || {
      id: eid,
      title: tx.event || "Acara",
      organizerName: tx.organizer || "Penyelenggara",
      sold: 0,
      revenue: 0,
      platformFee: 0,
      infaqCollected: 0,
      paidOrdersCount: 0,
    };

    existing.sold += Number(tx.ticketsCount || 0);
    existing.revenue += Number(tx.netTicketAmount ?? tx.subtotal ?? 0);
    existing.platformFee += Number(tx.platformFee || 0);
    existing.infaqCollected += Number(tx.infaq || 0);
    existing.paidOrdersCount += 1;
    byEvent.set(eid, existing);
  }

  return Array.from(byEvent.values()).sort(
    (a, b) => b.revenue + b.infaqCollected - (a.revenue + a.infaqCollected)
  );
}

export function mapApiPenarikanDanaRow(row, organizerById = new Map()) {
  if (!row) return null;
  return {
    id: `WD-${row.id}`,
    rawId: row.id,
    penyelenggaraId: row.penyelenggaraId,
    organizerName:
      row.penyelenggara?.nama ||
      organizerById.get(Number(row.penyelenggaraId)) ||
      `EO #${row.penyelenggaraId}`,
    amount: Number(row.jumlah || 0),
    bankName: row.namaBank || "-",
    accountMasked: maskAccountNumber(row.nomorRekening),
    accountHolder: row.namaPemilikRekening || "-",
    status: String(row.status || "MENUNGGU").toUpperCase(),
    requestedAt: formatDateTimeWib(row.diajukanPada),
  };
}

export function mapApiPenarikanDonasiRow(row) {
  if (!row) return null;
  return {
    id: `DON-${row.id}`,
    rawId: row.id,
    amount: Number(row.jumlah || 0),
    status: String(row.status || "MENUNGGU").toUpperCase(),
    requestedBy: row.pengguna?.nama || row.pengguna?.email || "Super Admin",
    requestedAt: formatDateTimeWib(row.diajukanPada),
    updatedAt: formatDateTimeWib(row.diperbaruiPada),
  };
}

async function fetchJsonSafe(url) {
  const res = await authFetch(url, { cache: "no-store" });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

/**
 * Muat seluruh transaksi & e-ticket untuk halaman /dashboard-admin/transaksi.
 */
export async function getAdminTransactionsData() {
  const [pesananRes, tiketRes, eventsRes, orgRes] = await Promise.all([
    fetchJsonSafe("/api/pesanan?page=1&limit=100"),
    fetchJsonSafe("/api/tiket?page=1&limit=100"),
    fetchJsonSafe("/api/events"),
    fetchJsonSafe("/api/penyelenggara?limit=100"),
  ]);

  if (!pesananRes.ok && !tiketRes.ok) {
    throw new Error(
      pesananRes.json?.error ||
        tiketRes.json?.error ||
        "Gagal memuat data transaksi dari server."
    );
  }

  const rawOrders = Array.isArray(pesananRes.json?.data) ? pesananRes.json.data : [];
  const rawTickets = Array.isArray(tiketRes.json?.data) ? tiketRes.json.data : [];
  const rawEvents = Array.isArray(eventsRes.json)
    ? eventsRes.json
    : Array.isArray(eventsRes.json?.data)
      ? eventsRes.json.data
      : [];
  const rawOrgs = Array.isArray(orgRes.json?.data)
    ? orgRes.json.data
    : Array.isArray(orgRes.json)
      ? orgRes.json
      : [];

  const organizerById = new Map(rawOrgs.map((o) => [Number(o.id), o.nama || "Penyelenggara"]));
  const organizerByEventId = new Map(
    rawEvents.map((ev) => [
      Number(ev.id),
      organizerById.get(Number(ev.penyelenggaraId)) || "Penyelenggara",
    ])
  );

  const transactions = mapApiPesananToAdminTransactions(rawOrders, { organizerByEventId });
  const tickets = mapApiTicketsToAdminRows(rawTickets, { organizerByEventId });

  return {
    transactions,
    tickets,
    meta: {
      totalOrders: Number(pesananRes.json?.meta?.total ?? transactions.length),
      totalTickets: Number(tiketRes.json?.meta?.total ?? tickets.length),
    },
  };
}

/**
 * Muat data lengkap halaman /dashboard-admin/keuangan:
 * transaksi riil, rekap per event, biaya platform aktif, penarikan donasi, dan antrean pencairan EO.
 */
export async function getAdminFinanceData() {
  const [pesananRes, eventsRes, orgRes, donasiRes, biayaRes, eoPayoutRes] =
    await Promise.all([
      fetchJsonSafe("/api/pesanan?page=1&limit=100"),
      fetchJsonSafe("/api/events"),
      fetchJsonSafe("/api/penyelenggara?limit=100"),
      fetchJsonSafe("/api/penarikan-donasi"),
      fetchJsonSafe("/api/biaya-platform"),
      fetchJsonSafe("/api/penarikan-dana"),
    ]);

  if (!pesananRes.ok && !donasiRes.ok) {
    throw new Error(
      pesananRes.json?.error ||
        donasiRes.json?.error ||
        "Gagal memuat data keuangan dari server."
    );
  }

  const rawOrders = Array.isArray(pesananRes.json?.data) ? pesananRes.json.data : [];
  const rawEvents = Array.isArray(eventsRes.json)
    ? eventsRes.json
    : Array.isArray(eventsRes.json?.data)
      ? eventsRes.json.data
      : [];
  const rawOrgs = Array.isArray(orgRes.json?.data)
    ? orgRes.json.data
    : Array.isArray(orgRes.json)
      ? orgRes.json
      : [];

  const organizerById = new Map(rawOrgs.map((o) => [Number(o.id), o.nama || "Penyelenggara"]));
  const organizerByEventId = new Map(
    rawEvents.map((ev) => [
      Number(ev.id),
      organizerById.get(Number(ev.penyelenggaraId)) || "Penyelenggara",
    ])
  );

  const transactions = mapApiPesananToAdminTransactions(rawOrders, { organizerByEventId });
  const eventFinance = aggregateAdminFinanceByEvent(transactions, rawEvents, organizerById);

  const paidTx = transactions.filter((t) => t.status === "DIBAYAR");
  const totalGmv = paidTx.reduce((sum, t) => sum + t.netTicketAmount, 0);
  const totalPlatformFee = paidTx.reduce((sum, t) => sum + t.platformFee, 0);
  const totalInfaq = paidTx.reduce((sum, t) => sum + t.infaq, 0);
  const infaqTxCount = paidTx.filter((t) => t.infaq > 0).length;

  const rawBiaya = Array.isArray(biayaRes.json)
    ? biayaRes.json
    : Array.isArray(biayaRes.json?.data)
      ? biayaRes.json.data
      : [];
  const activePlatformFeeConfig = rawBiaya.find((item) => item?.aktif) || rawBiaya[0] || null;

  const donationPayouts = (
    Array.isArray(donasiRes.json?.data) ? donasiRes.json.data : []
  )
    .map(mapApiPenarikanDonasiRow)
    .filter(Boolean);
  const donationAvailableBalance = Number(donasiRes.json?.saldoTersedia ?? 0);

  const eoPayoutAccessBlocked = eoPayoutRes.status === 403;
  const eoPayouts =
    eoPayoutRes.ok && Array.isArray(eoPayoutRes.json)
      ? eoPayoutRes.json
          .map((row) => mapApiPenarikanDanaRow(row, organizerById))
          .filter(Boolean)
      : [];

  return {
    summary: {
      totalGmv,
      totalPlatformFee,
      totalInfaq,
      infaqTxCount,
      paidOrdersCount: paidTx.length,
      donationAvailableBalance,
    },
    activePlatformFeeConfig,
    eventFinance,
    donationPayouts,
    eoPayouts,
    eoPayoutAccessBlocked,
  };
}

/**
 * Buat pengajuan pencairan donasi baru via POST /api/penarikan-donasi.
 */
export async function createAdminDonationPayout(jumlah) {
  const res = await authFetch("/api/penarikan-donasi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jumlah: Number(jumlah) }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || "Gagal mengajukan pencairan donasi.");
  }
  return mapApiPenarikanDonasiRow(json);
}

/**
 * Ubah status pencairan donasi via PATCH /api/penarikan-donasi/[id].
 */
export async function updateAdminDonationPayoutStatus(id, status) {
  const res = await authFetch(`/api/penarikan-donasi/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || "Gagal memperbarui status pencairan donasi.");
  }
  return mapApiPenarikanDonasiRow(json);
}

/**
 * Ubah status pencairan dana EO via PATCH /api/penarikan-dana/[id].
 */
export async function updateAdminEoPayoutStatus(id, status) {
  const res = await authFetch(`/api/penarikan-dana/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || "Gagal memperbarui status pencairan EO.");
  }
  return json;
}
