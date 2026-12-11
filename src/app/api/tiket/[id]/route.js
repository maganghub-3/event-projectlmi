import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { TIKET_INCLUDE, parseId, withQrCode } from "@/lib/tiket/helpers";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

// GET /api/tiket/[id]: detail tiket (PEMBELI pemilik, ADMIN_EVENT event
// terkait, atau SUPER_ADMIN).
export async function GET(request, context) {
  const { user, response } = requireRole(request, [
    "PEMBELI",
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID tiket tidak valid");

  try {
    const tiket = await prisma.tiket.findUnique({
      where: { id },
      include: TIKET_INCLUDE,
    });
    if (!tiket) {
      return NextResponse.json(
        { error: "Tiket tidak ditemukan" },
        { status: 404 },
      );
    }

    const pesanan = tiket.itemPesanan?.pesanan;

    if (user.peran === "PEMBELI") {
      if (pesanan?.penggunaId !== user.id) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    } else if (user.peran === "ADMIN_EVENT") {
      const pengguna = await prisma.pengguna.findUnique({
        where: { id: user.id },
        select: { penyelenggaraId: true },
      });
      if (!pengguna?.penyelenggaraId) {
        return badRequest("Akun admin belum terhubung ke penyelenggara");
      }
      if (pesanan?.event?.penyelenggaraId !== pengguna.penyelenggaraId) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    }

    return NextResponse.json({ data: await withQrCode(tiket) });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil tiket" },
      { status: 500 },
    );
  }
}
