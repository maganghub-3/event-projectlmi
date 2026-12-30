import { randomUUID } from "node:crypto";
import { buildTicketsPdf } from "./ticket-document.js";
import { sendTicketEmail, sendBuyerAccountCreatedEmail } from "../email.js";
import { DEFAULT_PASSWORD_PEMBELI, buildLoginUrl } from "../pesanan/akun.js";

function buildKodeQr(nomorPesanan, itemPesananId, urutan) {
  const base = String(nomorPesanan || "TIKET").replace(/[^a-zA-Z0-9-]/g, "");
  return `${base}-${itemPesananId}-${urutan}-${randomUUID().slice(0, 8)}`;
}

export async function issueTicketsForItems(client, items) {
  let created = 0;
  for (const item of items) {
    const totalTiket =
      Math.max(1, item.jumlah) *
      Math.max(1, item.paketBundling?.jumlah ?? 1);
    const sudahAda = item.tiket?.length ?? 0;
    const sisa = Math.max(0, totalTiket - sudahAda);

    if (sisa === 0) continue;

    await client.tiket.createMany({
      data: Array.from({ length: sisa }, (_, index) => ({
        itemPesananId: item.id,
        kodeQr: buildKodeQr(
          item.pesanan?.nomorPesanan,
          item.id,
          sudahAda + index + 1,
        ),
        namaPemegang: null,
        noIdentitasPemegang: null,
      })),
    });
    created += sisa;
  }
  return created;
}

export async function issueTicketsForPesanan(client, pesananId) {
  const items = await client.itemPesanan.findMany({
    where: { pesananId },
    select: {
      id: true,
      jumlah: true,
      paketBundling: { select: { jumlah: true } },
      tiket: { select: { id: true } },
      pesanan: { select: { nomorPesanan: true } },
    },
  });

  return issueTicketsForItems(client, items);
}

export async function sendTicketEmailForPesanan(client, pesananId) {
  const pesanan = await client.pesanan.findUnique({
    where: { id: pesananId },
    select: {
      id: true,
      nomorPesanan: true,
      namaPembeli: true,
      emailPembeli: true,
      total: true,
      akunDibuatOtomatis: true,
      kredensialTerkirimPada: true,
      event: { select: { nama: true, mulaiPada: true, lokasi: true, alamat: true } },
      item: {
        select: {
          jumlah: true,
          kategoriTiket: { select: { nama: true } },
          paketBundling: { select: { nama: true, jumlah: true } },
          tiket: { select: { id: true, kodeQr: true, status: true } },
        },
      },
    },
  });

  if (!pesanan?.emailPembeli) return { sent: false, reason: "no_email" };
  const totalTiket = (pesanan.item || []).reduce((n, it) => n + (it.tiket?.length || 0), 0);
  if (totalTiket === 0) return { sent: false, reason: "no_tickets" };

  const pdfBuffer = await buildTicketsPdf({ pesanan });
  const akunBaru =
    pesanan.akunDibuatOtomatis && !pesanan.kredensialTerkirimPada
      ? {
          email: pesanan.emailPembeli,
          password: DEFAULT_PASSWORD_PEMBELI,
          loginUrl: buildLoginUrl(),
        }
      : null;

  await sendTicketEmail({
    to: pesanan.emailPembeli,
    namaPembeli: pesanan.namaPembeli,
    nomorPesanan: pesanan.nomorPesanan,
    namaEvent: pesanan.event?.nama,
    tanggalEvent: pesanan.event?.mulaiPada
      ? new Date(pesanan.event.mulaiPada).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" })
      : "-",
    lokasi: pesanan.event?.lokasi || pesanan.event?.alamat || "-",
    totalTiket,
    pdfBuffer,
    akunBaru,
  });

  if (akunBaru) {
    await client.pesanan.update({
      where: { id: pesanan.id },
      data: { kredensialTerkirimPada: new Date() },
    });
  }

  return { sent: true };
}

// Kirim email kredensial saja untuk pesanan dengan akun auto-create yang
// belum pernah menerima kredensial (mis. pesanan dibatalkan/kedaluwarsa).
export async function sendPendingCredentialEmailForPesanan(client, pesananId) {
  const pesanan = await client.pesanan.findUnique({
    where: { id: pesananId },
    select: {
      id: true,
      namaPembeli: true,
      emailPembeli: true,
      akunDibuatOtomatis: true,
      kredensialTerkirimPada: true,
    },
  });

  if (
    !pesanan?.akunDibuatOtomatis ||
    pesanan.kredensialTerkirimPada ||
    !pesanan.emailPembeli
  ) {
    return { sent: false };
  }

  await sendBuyerAccountCreatedEmail({
    nama: pesanan.namaPembeli,
    email: pesanan.emailPembeli,
    password: DEFAULT_PASSWORD_PEMBELI,
    loginUrl: buildLoginUrl(),
  });

  await client.pesanan.update({
    where: { id: pesanan.id },
    data: { kredensialTerkirimPada: new Date() },
  });

  return { sent: true };
}

export async function issueTicketsAndNotifyForPesanan(client, pesananId, { notify = true } = {}) {
  const created = await issueTicketsForPesanan(client, pesananId);
  if (!notify || created <= 0) return { created, emailSent: false };
  try {
    const result = await sendTicketEmailForPesanan(client, pesananId);
    return { created, emailSent: !!result.sent, emailReason: result.reason };
  } catch (err) {
    console.error("[ticket-email] gagal kirim email tiket:", err);
    return { created, emailSent: false, emailError: err?.message || "Gagal mengirim email tiket" };
  }
}
