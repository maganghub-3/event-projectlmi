import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBuyerFromRequest } from "@/lib/buyer-api-auth";

export async function GET(request, { params }) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });

  const order = await prisma.pesanan.findFirst({
    where: { id, penggunaId: buyer.id },
    include: {
      event: { select: { nama: true, slug: true, mulaiPada: true, timezone: true, lokasi: true, refundPolicy: true } },
      pembayaran: { orderBy: { id: "desc" }, take: 1, select: { metode: true, status: true, referensiGateway: true } },
      item: { include: { kategoriTiket: { select: { nama: true } }, paketBundling: { select: { nama: true, jumlah: true } }, tiket: { select: { id: true, kodeQr: true, status: true, namaPemegang: true } } } },
      pengajuanRefund: { orderBy: { diajukanPada: "desc" }, take: 1, select: { status: true, alasan: true, diajukanPada: true } },
    },
  });
  if (!order) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });

  const expired = order.status === "MENUNGGU" && order.kedaluwarsaPada && order.kedaluwarsaPada <= new Date();
  const paid = order.status === "DIBAYAR";
  return NextResponse.json({ order: {
    id: order.id,
    number: order.nomorPesanan,
    status: expired ? "KEDALUWARSA" : order.status,
    createdAt: order.dibuatPada,
    expiresAt: order.kedaluwarsaPada,
    subtotal: Number(order.subtotal),
    discount: Number(order.potongan),
    serviceFee: Number(order.biayaAdmin),
    total: Number(order.total),
    payment: order.pembayaran[0] || null,
    serverTime: new Date(),
    event: order.event,
    refund: order.pengajuanRefund[0] || null,
    items: order.item.map((item) => ({
      ticketType: item.kategoriTiket.nama,
      bundleName: item.paketBundling?.nama || null,
      quantity: item.jumlah,
      tickets: paid ? item.tiket.map((ticket) => ({ id: ticket.id, code: ticket.kodeQr, status: ticket.status, holder: ticket.namaPemegang })) : [],
    })),
  } }, { headers: { "Cache-Control": "private, no-store" } });
}
