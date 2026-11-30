import { prisma } from "@/lib/prisma";
import { findOwnedEvent } from "@/lib/kategoriTiket/service";

export function findKodePromo(id) {
  return prisma.kodePromo.findUnique({ where: { id } });
}

export function countPesanan(kodePromoId) {
  return prisma.pesanan.count({ where: { kodePromoId } });
}

export async function ensureOwnedEventId(user, eventId) {
  const owned = await findOwnedEvent(user, eventId);
  if (owned.error) {
    return { error: owned.error, status: owned.status };
  }
  return owned;
}
