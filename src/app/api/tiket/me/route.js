import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import { TIKET_INCLUDE, withQrCode, parseId } from "@/lib/tiket/helpers";
import { issueTicketsForItems } from "@/lib/tiket/issuance";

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
        select: { id: true, kodeQr: true, namaPemegang: true },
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

// POST /api/tiket/me: melengkapi/menyimpan data pemegang tiket milik PEMBELI.
// Tiket sudah terbit otomatis saat pembayaran DIBAYAR; endpoint ini tetap
export async function POST(request) {
  const user = getAuthUser(request);
  if (user && user.peran !== "PEMBELI") {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const itemPesananId = parseId(body?.itemPesananId);
  if (!itemPesananId) return badRequest("itemPesananId tidak valid");
  const nomorPesanan =
    typeof body?.nomorPesanan === "string" ? body.nomorPesanan : null;

  const pemegang = Array.isArray(body?.pemegang) ? body.pemegang : [];

  try {
    const item = await prisma.itemPesanan.findUnique({
      where: { id: itemPesananId },
      include: {
        paketBundling: { select: { jumlah: true } },
        pesanan: {
          select: {
            penggunaId: true,
            status: true,
            nomorPesanan: true,
          },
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
    if (user) {
      if (item.pesanan.penggunaId !== user.id) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    } else if (!nomorPesanan || item.pesanan.nomorPesanan !== nomorPesanan) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
    if (item.pesanan.status !== "DIBAYAR") {
      return badRequest("Tiket hanya terbit setelah pembayaran berhasil");
    }

    const tickets = await prisma.$transaction(async (tx) => {
      // Pastikan semua tiket sudah terbit (untuk data lama/backfill).
      await issueTicketsForItems(tx, [item]);

      const rows = await tx.tiket.findMany({
        where: { itemPesananId },
        orderBy: { id: "asc" },
      });

      for (
        let index = 0;
        index < rows.length && index < pemegang.length;
        index++
      ) {
        const person = pemegang[index];
        if (!person || typeof person !== "object") continue;

        const nama = person.nama ? String(person.nama).trim() : null;
        const noIdentitas = person.noIdentitas
          ? String(person.noIdentitas).trim()
          : null;
        if (!nama && !noIdentitas) continue;
        if (rows[index].status !== "VALID") continue;

        await tx.tiket.update({
          where: { id: rows[index].id },
          data: {
            ...(nama ? { namaPemegang: nama } : {}),
            ...(noIdentitas ? { noIdentitasPemegang: noIdentitas } : {}),
          },
        });
      }

      return tx.tiket.findMany({
        where: { itemPesananId },
        include: TIKET_INCLUDE,
        orderBy: { id: "asc" },
      });
    });

    const data = await Promise.all(tickets.map(withQrCode));

    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menerbitkan tiket" },
      { status: 500 },
    );
  }
}
