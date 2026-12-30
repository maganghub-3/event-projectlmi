import { prisma } from "@/lib/prisma";
import { CheckoutError } from "./errors";
import { isStatusAktif } from "./status";
import { sendPendingCredentialEmailForPesanan } from "@/lib/tiket/issuance";

export async function applyPromoCompensation(tx, kodePromoId, fromStatus, toStatus) {
  if (!kodePromoId) return;
  const fromAktif = isStatusAktif(fromStatus);
  const toAktif = isStatusAktif(toStatus);
  if (fromAktif === toAktif) return;

  if (toAktif) {
    const promo = await tx.kodePromo.findUnique({
      where: { id: kodePromoId },
      select: { kuota: true },
    });
    if (promo) {
      const hasil = await tx.kodePromo.updateMany({
        where: {
          id: kodePromoId,
          aktif: true,
          jumlahDipakai: { lt: promo.kuota },
        },
        data: { jumlahDipakai: { increment: 1 } },
      });
      if (hasil.count === 0) {
        throw new CheckoutError("Kuota kode promo sudah habis");
      }
    }
    return;
  }

  await tx.kodePromo.updateMany({
    where: { id: kodePromoId, jumlahDipakai: { gt: 0 } },
    data: { jumlahDipakai: { decrement: 1 } },
  });
}

export async function expireOverduePesanan(now = new Date()) {
  const overdue = await prisma.pesanan.findMany({
    where: {
      status: "MENUNGGU",
      kedaluwarsaPada: { lte: now },
    },
    select: { id: true, kodePromoId: true, status: true },
  });

  let updated = 0;
  for (const p of overdue) {
    const result = await prisma.$transaction(async (tx) => {
      const changed = await tx.pesanan.updateMany({
        where: { id: p.id, status: "MENUNGGU" },
        data: { status: "KEDALUWARSA" },
      });
      if (changed.count === 0) return false;
      await tx.pembayaran.updateMany({
        where: { pesananId: p.id, status: "MENUNGGU" },
        data: { status: "KEDALUWARSA" },
      });
      await applyPromoCompensation(tx, p.kodePromoId, p.status, "KEDALUWARSA");
      return true;
    });
    if (result) {
      updated += 1;
      try {
        await sendPendingCredentialEmailForPesanan(prisma, p.id);
      } catch (emailErr) {
        console.error("[ticket-email] gagal kirim email akun pembeli:", emailErr);
      }
    }
  }

  return { scanned: overdue.length, updated };
}
