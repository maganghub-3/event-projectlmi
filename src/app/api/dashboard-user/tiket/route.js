import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBuyerFromRequest } from "@/lib/buyer-api-auth";

export async function GET(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });
  const tickets = await prisma.tiket.findMany({
    where: { itemPesanan: { pesanan: { penggunaId: buyer.id, status: "DIBAYAR" } } },
    orderBy: { dibuatPada: "desc" },
    include: {
      itemPesanan: {
        include: {
          kategoriTiket: { include: { event: { select: { id: true, nama: true, slug: true, mulaiPada: true, selesaiPada: true, timezone: true, lokasi: true, address: true, mapUrl: true, status: true, refundPolicy: true } } } },
          pesanan: { select: { id: true, nomorPesanan: true, status: true, dibuatPada: true } },
          paketBundling: { select: { id: true, nama: true, jumlah: true } },
        },
      },
      validasi: { where: { hasil: "BERHASIL" }, orderBy: { dipindaiPada: "desc" }, take: 1, select: { dipindaiPada: true } },
    },
  });
  return NextResponse.json({ tickets: tickets.map((ticket) => ({
    id: ticket.id,
    code: ticket.kodeQr,
    holder: ticket.namaPemegang,
    status: ticket.status,
    checkedInAt: ticket.validasi[0]?.dipindaiPada || null,
    bundle: ticket.itemPesanan.paketBundling,
    ticketType: ticket.itemPesanan.kategoriTiket.nama,
    order: ticket.itemPesanan.pesanan,
    event: ticket.itemPesanan.kategoriTiket.event,
  })) }, { headers: { "Cache-Control": "private, no-store" } });
}
