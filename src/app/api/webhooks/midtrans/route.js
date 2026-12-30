import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  mapTransactionStatus,
  verifyNotificationSignature,
} from "@/lib/payment/midtrans";
import { validateStatusTransition } from "@/lib/pesanan/status";
import { applyPromoCompensation } from "@/lib/pesanan/status-service";
import {
  issueTicketsForPesanan,
  sendTicketEmailForPesanan,
} from "@/lib/tiket/issuance";

// Status pembayaran yang sepadan dengan status pesanan.
const STATUS_PEMBAYARAN = {
  MENUNGGU: "MENUNGGU",
  DIBAYAR: "BERHASIL",
  DIBATALKAN: "GAGAL",
  KEDALUWARSA: "KEDALUWARSA",
};

// POST /api/webhooks/midtrans
// Menerima notifikasi pembayaran Midtrans, memverifikasi signature, lalu
// menyinkronkan status pesanan dan pembayaran. Endpoint ini publik karena
// dipanggil Midtrans; keasliannya dijaga oleh signature_key.
export async function POST(request) {
  const payload = await request.json().catch(() => null);
  if (!payload?.order_id || !payload?.transaction_status) {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  let valid = false;
  try {
    valid = verifyNotificationSignature(payload);
  } catch (err) {
    return NextResponse.json(
      { error: "Konfigurasi Midtrans belum lengkap" },
      { status: 500 },
    );
  }
  if (!valid) {
    return NextResponse.json({ error: "Signature tidak valid" }, { status: 401 });
  }

  const pesanan = await prisma.pesanan.findUnique({
    where: { nomorPesanan: payload.order_id },
    select: {
      id: true,
      status: true,
      total: true,
      kodePromoId: true,
      akunDibuatOtomatis: true,
      kredensialTerkirimPada: true,
    },
  });

  if (!pesanan) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan" },
      { status: 404 },
    );
  }

  const gross = Number(payload.gross_amount);
  if (!Number.isFinite(gross) || Math.round(gross) !== Math.round(Number(pesanan.total))) {
    return NextResponse.json(
      { error: "Nominal tidak sesuai dengan pesanan" },
      { status: 400 },
    );
  }

  const target = mapTransactionStatus(payload);
  const statusPembayaran = STATUS_PEMBAYARAN[target] ?? "MENUNGGU";
  const referensi = payload.transaction_id ?? undefined;

  try {
    // Notifikasi berulang dengan status yang sama: cukup sinkronkan pembayaran.
    // Tetap pastikan tiket sudah terbit untuk pesanan DIBAYAR (self-healing).
    if (pesanan.status === target) {
      let issuedCount = 0;
      await prisma.$transaction(async (tx) => {
        await tx.pembayaran.updateMany({
          where: { pesananId: pesanan.id },
          data: {
            status: statusPembayaran,
            referensiGateway: referensi,
            ...(target === "DIBAYAR" ? { dibayarPada: new Date() } : {}),
          },
        });

        if (target === "DIBAYAR") {
          issuedCount = await issueTicketsForPesanan(tx, pesanan.id);
        }
      });
      if (
        target === "DIBAYAR" &&
        (issuedCount > 0 ||
          (pesanan.akunDibuatOtomatis && !pesanan.kredensialTerkirimPada))
      ) {
        try {
          await sendTicketEmailForPesanan(prisma, pesanan.id);
        } catch (emailErr) {
          console.error("[ticket-email] gagal kirim email tiket:", emailErr);
        }
      }
      return NextResponse.json({ received: true, status: target });
    }

    const transitionError = validateStatusTransition(pesanan.status, target);
    if (transitionError) {
      // Abaikan transisi yang tidak diizinkan, tetapi tetap balas 200 agar
      // Midtrans tidak mengulang notifikasi terus-menerus.
      return NextResponse.json({
        received: true,
        ignored: true,
        reason: transitionError,
      });
    }

    let issuedCount = 0;
    await prisma.$transaction(async (tx) => {
      const changed = await tx.pesanan.updateMany({
        where: { id: pesanan.id, status: pesanan.status },
        data: { status: target },
      });
      if (changed.count === 0) return;

      await tx.pembayaran.updateMany({
        where: { pesananId: pesanan.id },
        data: {
          status: statusPembayaran,
          referensiGateway: referensi,
          ...(target === "DIBAYAR" ? { dibayarPada: new Date() } : {}),
        },
      });

      await applyPromoCompensation(
        tx,
        pesanan.kodePromoId,
        pesanan.status,
        target,
      );

      if (target === "DIBAYAR") {
        issuedCount = await issueTicketsForPesanan(tx, pesanan.id);
      }
    });

    if (
      target === "DIBAYAR" &&
      (issuedCount > 0 ||
        (pesanan.akunDibuatOtomatis && !pesanan.kredensialTerkirimPada))
    ) {
      try {
        await sendTicketEmailForPesanan(prisma, pesanan.id);
      } catch (emailErr) {
        console.error("[ticket-email] gagal kirim email tiket:", emailErr);
      }
    }

    return NextResponse.json({ received: true, status: target });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memproses notifikasi pembayaran" },
      { status: 500 },
    );
  }
}
