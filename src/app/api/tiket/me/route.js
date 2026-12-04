import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { TIKET_INCLUDE, withQrCode, parseId } from "@/lib/tiket/helpers";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

// GET /api/tiket/me: daftar tiket milik PEMBELI yang sedang login.
export async function GET(request) {
  const { user, response } = requireRole(request, "PEMBELI");
  if (response) return response;

  const where = { itemPesanan: { pesanan: { penggunaId: user.id } } };

  const page = Math.max(
    1,
    Number(request.nextUrl.searchParams.get("page") || 1),
  );
  const limit = Math.min(
    100,
    Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 20)),
  );
  const skip = (page - 1) * limit;

  try {
    const [total, data] = await prisma.$transaction([
      prisma.tiket.count({ where }),
      prisma.tiket.findMany({
        where,
        select: { id: true, kodeQr: true, namaPembeli: true },
        orderBy: { dibuatPada: "desc" },
        skip,
        take: limit,
      }),
    ]);

    const tickets = await Promise.all(data.map(withQrCode));

    return NextResponse.json({ data: tickets, meta: { page, limit, total } });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil tiket" },
      { status: 500 },
    );
  }
}

// POST /api/tiket/me: menerbitkan tiket untuk item pesanan milik PEMBELI.
// Body: { itemPesananId, pemegang?: [{ nama, noIdentitas }] }
// Jumlah tiket mengikuti jumlah item dikali isi paket bundling, dan hanya
// dibuat bila belum ada sehingga pemanggilan ulang bersifat idempoten.
export async function POST(request) {
  const { user, response } = requireRole(request, "PEMBELI");
  if (response) return response;

  const body = await request.json().catch(() => null);
  const itemPesananId = parseId(body?.itemPesananId);
  if (!itemPesananId) return badRequest("itemPesananId tidak valid");

  const pemegang = Array.isArray(body?.pemegang) ? body.pemegang : [];

  try {
    const item = await prisma.itemPesanan.findUnique({
      where: { id: itemPesananId },
      include: {
        paketBundling: { select: { jumlah: true } },
        pesanan: {
          select: { penggunaId: true, status: true, nomorPesanan: true },
        },
        tiket: { select: { id: true } },
      },
    });

    if (!item) {
      return NextResponse.json(
        { error: "Item pesanan tidak ditemukan" },
        { status: 404 },
      );
    }
    if (item.pesanan.penggunaId !== user.id) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
    if (item.pesanan.status !== "DIBAYAR") {
      return badRequest("Tiket hanya terbit setelah pembayaran berhasil");
    }

    const totalTiket =
      Math.max(1, item.jumlah) * Math.max(1, item.paketBundling?.jumlah ?? 1);
    const sisa = Math.max(0, totalTiket - item.tiket.length);

    if (sisa > 0) {
      const base = String(item.pesanan.nomorPesanan || "TIKET").replace(
        /[^a-zA-Z0-9-]/g,
        "",
      );
      const offset = item.tiket.length;

      await prisma.tiket.createMany({
        data: Array.from({ length: sisa }, (_, index) => {
          const person = pemegang[offset + index] ?? {};
          return {
            itemPesananId,
            kodeQr: `${base}-${itemPesananId}-${offset + index + 1}-${randomUUID().slice(0, 8)}`,
            namaPemegang: person.nama ? String(person.nama).trim() : null,
            noIdentitasPemegang: person.noIdentitas
              ? String(person.noIdentitas).trim()
              : null,
          };
        }),
      });
    }

    const data = await prisma.tiket.findMany({
      where: { itemPesananId },
      include: TIKET_INCLUDE,
      orderBy: { id: "asc" },
    });

    const tickets = await Promise.all(data.map(withQrCode));

    return NextResponse.json({ data: tickets }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menerbitkan tiket" },
      { status: 500 },
    );
  }
}
