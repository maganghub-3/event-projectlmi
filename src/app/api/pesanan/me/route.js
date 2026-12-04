import { NextResponse } from "next/server";
import { requireRole } from "@/lib/authMiddleware";
import { prisma } from "@/lib/prisma";

export async function GET(request) {
  const { user, response } = requireRole(request, "PEMBELI");
  if (response) return response;

  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || 1));
  const limit = Math.min(
    100,
    Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 20)),
  );
  const skip = (page - 1) * limit;
  const where = { penggunaId: user.id };

  try {
    const [total, data] = await prisma.$transaction([
      prisma.pesanan.count({ where }),
      prisma.pesanan.findMany({
        where,
        include: {
          event: { select: { id: true, nama: true } },
          item: {
            include: {
              kategoriTiket: true,
              paketBundling: true,
            },
          },
          pembayaran: true,
        },
        orderBy: { dibuatPada: "desc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({ data, meta: { page, limit, total } });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil pesanan" },
      { status: 500 },
    );
  }
}
