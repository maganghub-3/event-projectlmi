import { prisma } from "@/lib/prisma";
import { hitungBiayaAdmin } from "@/lib/pesanan/pricing";

const STATUS_PENARIKAN_AKTIF = ["MENUNGGU", "DISETUJUI", "DICAIRKAN"];

export async function getAdminPenyelenggaraId(userId) {
  const pengguna = await prisma.pengguna.findUnique({
    where: { id: userId },
    select: { penyelenggaraId: true },
  });
  return pengguna?.penyelenggaraId ?? null;
}

export async function getSaldoTersedia(penyelenggaraId, excludePenarikanId = null) {
  const [pendapatan, ditarik, biayaPlatform] = await Promise.all([
    prisma.pesanan.aggregate({
      where: {
        status: "DIBAYAR",
        event: { penyelenggaraId },
      },
      _sum: { total: true, donasi: true },
    }),
    prisma.penarikanDana.aggregate({
      where: {
        penyelenggaraId,
        status: { in: STATUS_PENARIKAN_AKTIF },
        ...(excludePenarikanId ? { id: { not: excludePenarikanId } } : {}),
      },
      _sum: { jumlah: true },
    }),
    prisma.biayaPlatform.findMany({ where: { aktif: true } }),
  ]);

  // Donasi bukan hak penyelenggara, jadi dikeluarkan dari saldo yang
  // bisa diajukan melalui penarikan dana event.
  const totalPendapatan =
    Number(pendapatan._sum.total ?? 0) - Number(pendapatan._sum.donasi ?? 0);
  const totalDitarik = Number(ditarik._sum.jumlah ?? 0);

  // Biaya platform aktif otomatis dipotong dari total dana penyelenggara
  // sehingga jumlah yang dapat ditarik sudah bersih dari biaya platform.
  const totalBiayaPlatform = hitungBiayaAdmin(biayaPlatform);

  const saldo = totalPendapatan - totalDitarik - totalBiayaPlatform;
  return Math.round(Math.max(saldo, 0) * 100) / 100;
}

// Saldo donasi dikelola platform dan hanya dapat dicairkan SUPER_ADMIN.
export async function getSaldoDonasiTersedia(excludePenarikanId = null) {
  const [pemasukan, ditarik] = await Promise.all([
    prisma.pesanan.aggregate({
      where: { status: "DIBAYAR" },
      _sum: { donasi: true },
    }),
    prisma.penarikanDonasi.aggregate({
      where: {
        status: { in: STATUS_PENARIKAN_AKTIF },
        ...(excludePenarikanId ? { id: { not: excludePenarikanId } } : {}),
      },
      _sum: { jumlah: true },
    }),
  ]);

  const totalDonasi = Number(pemasukan._sum.donasi ?? 0);
  const totalDitarik = Number(ditarik._sum.jumlah ?? 0);
  return Math.round((totalDonasi - totalDitarik) * 100) / 100;
}
