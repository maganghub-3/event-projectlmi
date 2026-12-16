// Akses database dan aturan kepemilikan untuk domain kategori tiket.
import { prisma } from "@/lib/prisma";

// Memastikan event yang dituju ada dan dimiliki penyelenggara dari admin
// yang sedang login.
export async function findOwnedEvent(user, eventId) {
  const pengguna = await prisma.pengguna.findUnique({
    where: { id: user.id },
    select: { penyelenggaraId: true },
  });
  if (!pengguna?.penyelenggaraId) {
    return { error: "Akun admin belum terhubung ke penyelenggara", status: 400 };
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, penyelenggaraId: true, status: true },
  });
  if (!event) {
    return { error: "Event tidak ditemukan", status: 404 };
  }
  if (event.penyelenggaraId !== pengguna.penyelenggaraId) {
    return { error: "Akses ditolak", status: 403 };
  }
  if (event.status === "DIHAPUS") {
    return { error: "Event sudah dihapus", status: 400 };
  }

  return { event };
}

// Menghitung baris item pesanan yang memakai kategori tiket ini.
export function countItemPesanan(kategoriTiketId) {
  return prisma.itemPesanan.count({ where: { kategoriTiketId } });
}

// Menghapus kategori tiket beserta paket bundling-nya.
// Pemanggil wajib memastikan kategori belum dipakai oleh pesanan/tiket.
export function deleteKategoriTiket(id) {
  return prisma.$transaction([
    prisma.paketBundling.deleteMany({ where: { kategoriTiketId: id } }),
    prisma.kategoriTiket.delete({ where: { id } }),
  ]);
}
