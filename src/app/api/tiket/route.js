import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { TIKET_INCLUDE, withQrCode } from "@/lib/tiket/helpers";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

// GET /api/tiket: daftar tiket khusus admin.
// - ADMIN_EVENT: hanya tiket dari event yang dikelola penyelenggaranya.
// - SUPER_ADMIN: seluruh tiket dari semua event.
// Tiket milik pembeli tersedia di /api/tiket/me.
export async function GET(request) {
  const { user, response } = requireRole(request, [
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const where = {};

  try {
    if (user.peran === "ADMIN_EVENT") {
      const pengguna = await prisma.pengguna.findUnique({
        where: { id: user.id },
        select: { penyelenggaraId: true },
      });
      if (!pengguna?.penyelenggaraId) {
        return badRequest("Akun admin belum terhubung ke penyelenggara");
      }
      where.itemPesanan = {
        pesanan: { event: { penyelenggaraId: pengguna.penyelenggaraId } },
      };
    }

    const page = Math.max(
      1,
      Number(request.nextUrl.searchParams.get("page") || 1),
    );
    const limit = Math.min(
      100,
      Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 20)),
    );
    const skip = (page - 1) * limit;

    const [total, data] = await prisma.$transaction([
      prisma.tiket.count({ where }),
      prisma.tiket.findMany({
        where,
        include: TIKET_INCLUDE,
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
