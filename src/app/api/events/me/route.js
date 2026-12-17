import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";

export async function GET(request) {
  const { user, response } = requireRole(request, ["ADMIN_EVENT", "SUPER_ADMIN"]);
  if (response) return response;

  try {
    let where = {};

    if (user.peran === "ADMIN_EVENT") {
      const pengguna = await prisma.pengguna.findUnique({
        where: { id: user.id },
        select: { penyelenggaraId: true },
      });
      if (!pengguna?.penyelenggaraId) {
        return NextResponse.json(
          { error: "Akun admin belum terhubung ke penyelenggara" },
          { status: 400 },
        );
      }
      where = { penyelenggaraId: pengguna.penyelenggaraId };
    }

    const events = await prisma.event.findMany({
      where,
      include: {
        kategoriEvent: { select: { id: true, label: true } },
        subKategoriEvent: { select: { id: true, label: true } },
      },
      orderBy: { mulaiPada: "desc" },
    });

    return NextResponse.json(
      events.length === 0 ? { message: "Data Events Kosong" } : events,
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil event" },
      { status: 500 },
    );
  }
}
