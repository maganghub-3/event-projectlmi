import { prisma } from "@/lib/prisma";
import { findOwnedEvent } from "@/lib/kategoriTiket/service";

export function findPaketBundling(id) {
  return prisma.paketBundling.findUnique({
    where: { id },
    select: {
      id: true,
      kategoriTiketId: true,
      nama: true,
      jumlah: true,
      harga: true,
      kategoriTiket: {
        select: {
          eventId: true,
          event: { select: { penyelenggaraId: true } },
        },
      },
    },
  });
}

export async function ensureOwnedKategoriTiket(user, kategoriTiketId) {
  const kategori = await prisma.kategoriTiket.findUnique({
    where: { id: kategoriTiketId },
    select: { id: true, eventId: true },
  });
  if (!kategori) {
    return { error: "Kategori tiket tidak ditemukan", status: 404 };
  }

  const owned = await findOwnedEvent(user, kategori.eventId);
  if (owned.error) {
    return { error: owned.error, status: owned.status };
  }

  return { kategori };
}

export function countItemPesanan(paketBundlingId) {
  return prisma.itemPesanan.count({ where: { paketBundlingId } });
}

export function deletePaketBundling(id) {
  return prisma.paketBundling.delete({ where: { id } });
}
