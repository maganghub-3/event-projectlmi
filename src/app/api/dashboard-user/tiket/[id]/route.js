import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBuyerFromRequest } from "@/lib/buyer-api-auth";

async function ownedTicket(ticketId, buyerId) {
  return prisma.tiket.findFirst({
    where: {
      id: ticketId,
      itemPesanan: { pesanan: { penggunaId: buyerId, status: "DIBAYAR" } },
    },
    include: {
      itemPesanan: {
        include: {
          kategoriTiket: {
            include: {
              event: {
                include: {
                  penyelenggara: {
                    select: { nama: true, emailPublik: true, whatsapp: true },
                  },
                },
              },
            },
          },
          pesanan: { select: { id: true, nomorPesanan: true, status: true } },
        },
      },
      validasi: {
        where: { hasil: "BERHASIL" },
        orderBy: { dipindaiPada: "desc" },
        take: 1,
      },
    },
  });
}

export async function GET(request, { params }) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi pembeli tidak valid." }, { status: 401 });
  const { id } = await params;
  const ticketId = Number(id);
  if (!Number.isSafeInteger(ticketId) || ticketId < 1) return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  const ticket = await ownedTicket(ticketId, buyer.id);
  if (!ticket) return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ ticket: {
    id: ticket.id,
    code: ticket.kodeQr,
    holder: ticket.namaPemegang,
    status: ticket.status,
    checkedInAt: ticket.validasi[0]?.dipindaiPada || null,
    order: ticket.itemPesanan.pesanan,
    type: ticket.itemPesanan.kategoriTiket.nama,
    event: ticket.itemPesanan.kategoriTiket.event,
  } }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request, { params }) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi pembeli tidak valid." }, { status: 401 });
  const { id } = await params;
  const ticketId = Number(id);
  if (!Number.isSafeInteger(ticketId) || ticketId < 1) return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  const ticket = await ownedTicket(ticketId, buyer.id);
  if (!ticket) return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  if (ticket.status !== "VALID" || ticket.validasi.length) return NextResponse.json({ error: "Nama pemegang tiket ini sudah terkunci." }, { status: 409 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data tidak valid." }, { status: 400 }); }
  const holder = typeof body?.holder === "string" ? body.holder.trim() : "";
  if (!holder || holder.length > 150) return NextResponse.json({ error: "Nama pemegang wajib diisi (maksimal 150 karakter)." }, { status: 400 });
  const updated = await prisma.tiket.update({ where: { id: ticket.id }, data: { namaPemegang: holder }, select: { id: true, namaPemegang: true } });
  return NextResponse.json({ ticket: { id: updated.id, holder: updated.namaPemegang } }, { headers: { "Cache-Control": "private, no-store" } });
}
