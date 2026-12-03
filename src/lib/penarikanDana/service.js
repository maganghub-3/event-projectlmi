import { prisma } from "@/lib/prisma";

const STATUS_PENARIKAN_AKTIF = ["MENUNGGU", "DISETUJUI", "DICAIRKAN"];

export async function getAdminPenyelenggaraId(userId) {
  const pengguna = await prisma.pengguna.findUnique({
    where: { id: userId },
    select: { penyelenggaraId: true },
  });
  return pengguna?.penyelenggaraId ?? null;
}

export async function getSaldoTersedia(penyelenggaraId, excludePenarikanId = null) {
  const [pendapatan, ditarik] = await Promise.all([
    prisma.pesanan.aggregate({
      where: {
        status: "DIBAYAR",
        event: { penyelenggaraId },
      },
      _sum: { total: true },
    }),
    prisma.penarikanDana.aggregate({
      where: {
        penyelenggaraId,
        status: { in: STATUS_PENARIKAN_AKTIF },
        ...(excludePenarikanId ? { id: { not: excludePenarikanId } } : {}),
      },
      _sum: { jumlah: true },
    }),
  ]);

  const totalPendapatan = Number(pendapatan._sum.total ?? 0);
  const totalDitarik = Number(ditarik._sum.jumlah ?? 0);
  return Math.round((totalPendapatan - totalDitarik) * 100) / 100;
}
