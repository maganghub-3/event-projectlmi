import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBuyerFromRequest } from "@/lib/buyer-api-auth";

const REFUND_STATUSES = new Set(["DIAJUKAN", "DIPROSES", "DISETUJUI", "DITOLAK"]);

export async function GET(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });
  const refunds = await prisma.pengajuanRefund.findMany({
    where: { penggunaId: buyer.id },
    orderBy: { diajukanPada: "desc" },
    include: { pesanan: { select: { id: true, nomorPesanan: true, event: { select: { nama: true } } } } },
  });
  return NextResponse.json({ refunds: refunds.filter((item) => REFUND_STATUSES.has(item.status)) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Isi formulir refund belum benar." }, { status: 400 }); }
  const orderId = Number(body?.orderId);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!Number.isSafeInteger(orderId) || orderId < 1 || reason.length < 10 || reason.length > 1000) {
    return NextResponse.json({ error: "Pilih pesanan dan tulis alasan refund minimal 10 karakter." }, { status: 400 });
  }

  const order = await prisma.pesanan.findFirst({
    where: { id: orderId, penggunaId: buyer.id },
    include: { event: { select: { refundPolicy: true, mulaiPada: true, status: true } } },
  });
  if (!order) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  if (order.status !== "DIBAYAR") return NextResponse.json({ error: "Refund hanya dapat diajukan untuk pesanan berhasil." }, { status: 409 });
  if (!order.event.refundPolicy || order.event.refundPolicy === "TANPA_REFUND") return NextResponse.json({ error: "Acara ini tidak menerima pengajuan refund." }, { status: 409 });
  if (order.event.refundPolicy === "REFUND_SEBELUM_HARI_H") {
    const deadline = new Date(order.event.mulaiPada);
    deadline.setDate(deadline.getDate() - 7);
    if (Date.now() >= deadline.getTime()) return NextResponse.json({ error: "Batas pengajuan refund untuk acara ini sudah lewat." }, { status: 409 });
  }
  const existing = await prisma.pengajuanRefund.findFirst({
    where: { pesananId: order.id, penggunaId: buyer.id, status: { not: "DITOLAK" } },
    select: { id: true },
  });
  if (existing) return NextResponse.json({ error: "Refund untuk pesanan ini sudah diajukan." }, { status: 409 });

  const refund = await prisma.pengajuanRefund.create({
    data: { pesananId: order.id, penggunaId: buyer.id, alasan: reason, status: "DIAJUKAN" },
    select: {
      id: true,
      pesananId: true,
      status: true,
      alasan: true,
      diajukanPada: true,
      pesanan: { select: { id: true, nomorPesanan: true, event: { select: { nama: true } } } },
    },
  });
  return NextResponse.json({ refund }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
