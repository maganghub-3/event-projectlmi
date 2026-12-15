// Lapisan layanan untuk pengecekan keaslian tiket publik berdasarkan ID Pesanan & Email.
//
// Kontrak endpoint backend yang disarankan (TODO Backend):
//   POST /api/tiket/cek-keaslian
//   Body: { nomorPesanan: string, email: string }
//   Respons 200:
//   {
//     data: {
//       nomorPesanan: string,
//       statusPesanan: "LUNAS" | "MENUNGGU_PEMBAYARAN" | "DIBATALKAN" | "KEDALUWARSA",
//       statusTiket: "VALID" | "TERPAKAI" | "DIBATALKAN" | "MENUNGGU_PEMBAYARAN",
//       namaEvent: string,
//       tanggalEvent: string,
//       lokasiEvent: string,
//       namaPemesan: string,
//       emailPemesan: string,
//       kategoriTiket: string,
//       jumlahTiket: number,
//       waktuCheckIn?: string | null,
//       tiketList?: Array<{ kode: string, namaPemegang: string, status: string }>
//     }
//   }
//   Respons 404: { error: "Pesanan atau tiket tidak ditemukan." }

import { readOrders } from "@/lib/booking-store";
import { resolveLandingEventBySlug } from "@/lib/public-event-store";

const MONTH_NAMES = {
  JAN: "Januari",
  FEB: "Februari",
  MAR: "Maret",
  APR: "April",
  MEI: "Mei",
  JUN: "Juni",
  JUL: "Juli",
  AGU: "Agustus",
  SEP: "September",
  OKT: "Oktober",
  NOV: "November",
  DES: "Desember",
};

function formatEventDate(event) {
  if (!event) return "—";
  if (event.mulaiPada) {
    const d = new Date(event.mulaiPada);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
  }
  if (event.day && event.month && event.year) {
    return `${event.day} ${MONTH_NAMES[event.month] || event.month} ${event.year}`;
  }
  return "—";
}

function normalizeTicketStatus(rawStatus, rawOrderStatus) {
  const s = String(rawStatus || "").toUpperCase();
  const o = String(rawOrderStatus || "").toUpperCase();

  if (s === "TERPAKAI" || s === "USED" || s === "CHECKED_IN") return "TERPAKAI";
  if (
    s === "DIBATALKAN" ||
    s === "CANCELLED" ||
    s === "BATAL" ||
    o === "DIBATALKAN" ||
    o === "CANCELLED" ||
    o === "KEDALUWARSA" ||
    o === "EXPIRED"
  ) {
    return "DIBATALKAN";
  }
  if (
    s === "MENUNGGU_PEMBAYARAN" ||
    o === "MENUNGGU_PEMBAYARAN" ||
    o === "PENDING" ||
    o === "DRAFT"
  ) {
    return "MENUNGGU_PEMBAYARAN";
  }
  if (s === "VALID" || s === "AKTIF" || o === "LUNAS" || o === "PAID") {
    return "VALID";
  }
  return "MENUNGGU_PEMBAYARAN";
}

function mapLocalOrderToVerification(order) {
  const event = resolveLandingEventBySlug(order.eventSlug);
  const tickets = Array.isArray(order.tickets) ? order.tickets : [];
  const totalTickets =
    tickets.length > 0
      ? tickets.length
      : Math.max(1, Number(order.qty || 1) * Number(order.ticketCount || 1));

  const allUsed =
    tickets.length > 0 &&
    tickets.every((t) => String(t.status || "").toUpperCase() === "TERPAKAI");

  const statusTiket = allUsed
    ? "TERPAKAI"
    : normalizeTicketStatus(tickets[0]?.status, order.status);

  return {
    found: true,
    source: "local",
    nomorPesanan: order.id,
    statusTiket,
    namaEvent: event?.title || order.eventTitle || "Event LMI",
    tanggalEvent: formatEventDate(event),
    lokasiEvent: event?.location || order.eventLocation || "—",
    namaPemesan: order.buyer?.name || "—",
    emailPemesan: order.buyer?.email || "",
    kategoriTiket: order.ticketTypeName || "Tiket Event",
    jumlahTiket: totalTickets,
    waktuCheckIn: null,
    tiketList: tickets.map((t, idx) => ({
      kode: t.code || t.kodeQr || `${order.id}-${idx + 1}`,
      namaPemegang: t.holderName || order.buyer?.name || "Peserta",
      status: normalizeTicketStatus(t.status, order.status),
    })),
  };
}

/**
 * Mengecek keaslian tiket berdasarkan ID Pesanan dan Email Pemesan.
 * Memanggil endpoint backend `POST /api/tiket/cek-keaslian` jika sudah tersedia;
 * apabila endpoint belum aktif di server (404/405), memeriksa pesanan tersimpan di sesi lokal.
 */
export async function verifyTicketAuthenticity({ orderId, email }) {
  const cleanOrderId = String(orderId || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();

  try {
    const res = await fetch("/api/tiket/cek-keaslian", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nomorPesanan: cleanOrderId,
        email: cleanEmail,
      }),
      cache: "no-store",
    });

    if (res.ok) {
      const json = await res.json().catch(() => ({}));
      const data = json.data || json;
      return {
        found: true,
        source: "api",
        nomorPesanan: data.nomorPesanan || cleanOrderId,
        statusTiket: normalizeTicketStatus(
          data.statusTiket || data.status,
          data.statusPesanan
        ),
        namaEvent: data.namaEvent || data.event?.nama || "Event LMI",
        tanggalEvent:
          data.tanggalEvent || formatEventDate(data.event) || "—",
        lokasiEvent: data.lokasiEvent || data.event?.lokasi || "—",
        namaPemesan: data.namaPemesan || data.pemesan?.nama || "—",
        emailPemesan: data.emailPemesan || cleanEmail,
        kategoriTiket: data.kategoriTiket || "Tiket Event",
        jumlahTiket: Number(data.jumlahTiket || 1),
        waktuCheckIn: data.waktuCheckIn || null,
        tiketList: Array.isArray(data.tiketList) ? data.tiketList : [],
      };
    }

    if (res.status === 404) {
      // Endpoint backend ada & mengembalikan "tidak ditemukan", atau endpoint belum dibuat.
      // Cek JSON respons: jika API mengembalikan `{ error: "..." }`, anggap respons riil server.
      const json = await res.json().catch(() => null);
      if (json && typeof json.error === "string" && json.error.trim()) {
        return {
          found: false,
          source: "api",
          message: json.error,
        };
      }
    } else if (res.status !== 405) {
      const json = await res.json().catch(() => ({}));
      throw new Error(
        json.error || "Gagal memverifikasi tiket ke server. Silakan coba lagi."
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Gagal memverifikasi")) {
      throw err;
    }
    // Jika endpoint publik belum tersedia, lanjutkan pemeriksaan ke pesanan lokal.
  }

  // Fallback ke data pesanan lokal (jika pengguna baru saja checkout di browser ini)
  const localOrders = readOrders();
  const matched = localOrders.find(
    (order) =>
      String(order.id || "").trim().toLowerCase() ===
        cleanOrderId.toLowerCase() &&
      String(order.buyer?.email || "").trim().toLowerCase() === cleanEmail
  );

  if (matched) {
    return mapLocalOrderToVerification(matched);
  }

  return {
    found: false,
    source: "none",
    message:
      "Data tiket tidak ditemukan. Pastikan ID Pesanan dan alamat email sesuai dengan yang digunakan saat pemesanan.",
  };
}
