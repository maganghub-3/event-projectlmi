import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBuyerFromRequest } from "@/lib/buyer-api-auth";

export async function GET(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi pembeli tidak valid." }, { status: 401 });

  const now = new Date();
  await prisma.pesanan.updateMany({
    where: { penggunaId: buyer.id, sumber: "ONLINE", status: "MENUNGGU", kedaluwarsaPada: { lte: now } },
    data: { status: "KEDALUWARSA" },
  });
  const orders = await prisma.pesanan.findMany({
    where: { penggunaId: buyer.id, sumber: "ONLINE" },
    orderBy: { dibuatPada: "desc" },
    include: {
      event: { select: { id: true, nama: true, slug: true, mulaiPada: true, selesaiPada: true, timezone: true, lokasi: true, address: true, mapUrl: true, status: true, refundPolicy: true, diperbaruiPada: true, penyelenggara: { select: { nama: true, emailPublik: true, whatsapp: true } } } },
      pembayaran: { orderBy: { id: "desc" }, take: 1, select: { metode: true, status: true } },
      item: { include: { kategoriTiket: { select: { nama: true } }, paketBundling: { select: { nama: true, jumlah: true } }, tiket: { select: { id: true, kodeQr: true, namaPemegang: true, status: true, validasi: { where: { hasil: "BERHASIL" }, orderBy: { dipindaiPada: "desc" }, take: 1, select: { dipindaiPada: true } } } } } },
      pengajuanRefund: { orderBy: { diajukanPada: "desc" }, take: 1, select: { status: true } },
    },
  });

  const result = orders.map((order) => {
    const expired = order.status === "MENUNGGU" && order.kedaluwarsaPada && order.kedaluwarsaPada <= now;
    const status = expired ? "KEDALUWARSA" : order.status;
    return {
      id: order.id,
      number: order.nomorPesanan,
      status,
      expiresAt: order.kedaluwarsaPada,
      total: Number(order.total),
      subtotal: Number(order.subtotal),
      discount: Number(order.potongan),
      serviceFee: Number(order.biayaAdmin),
      createdAt: order.dibuatPada,
      event: order.event,
      payment: order.pembayaran[0] || null,
      refundStatus: order.pengajuanRefund[0]?.status || null,
      items: order.item.map((item) => ({
        ticketType: item.kategoriTiket.nama,
        quantity: item.jumlah,
        bundleName: item.paketBundling?.nama || null,
        bundleQuantity: item.paketBundling?.jumlah || 1,
        tickets: status === "DIBAYAR" ? item.tiket.map((ticket) => ({
          id: ticket.id,
          code: ticket.kodeQr,
          holder: ticket.namaPemegang,
          status: ticket.status,
          checkedInAt: ticket.validasi[0]?.dipindaiPada || null,
        })) : [],
      })),
    };
  });

  return NextResponse.json({ orders: result, serverTime: now.toISOString() }, { headers: { "Cache-Control": "private, no-store" } });
}
