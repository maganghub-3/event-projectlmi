import { NextResponse } from "next/server";
import { requireRole } from "@/lib/authMiddleware";
import { prisma } from "@/lib/prisma";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET(request) {
  const { user, response } = requireRole(request, "PEMBELI");
  if (response) return response;

  try {
    const pesanan = await prisma.pesanan.findMany({
      where: { penggunaId: user.id },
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
    });

    return NextResponse.json(
      pesanan.length === 0 ? { message: "Pesanan kosong" } : pesanan,
    );
  } catch (err) {
    return NextResponse.json({ error: "Gagal mengambil pesanan" }, { status: 500 });
  }
}
