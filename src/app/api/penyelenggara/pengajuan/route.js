import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET(request) {
  const { user, response } = requireRole(request, ["SUPER_ADMIN", "ADMIN_EVENT"]);
  if (response) return response;

  const params = request.nextUrl.searchParams;
  const status = params.get("status");
  const where = {};
  if (status) where.status = status;

  if (user.peran === "ADMIN_EVENT") {
    const pengguna = await prisma.pengguna.findUnique({
      where: { id: user.id },
      select: { penyelenggaraId: true },
    });
    if (!pengguna?.penyelenggaraId) {
      return badRequest("Akun admin belum terhubung ke penyelenggara");
    }
    where.penyelenggaraId = pengguna.penyelenggaraId;
  }

  try {
    const data = await prisma.pengajuanPerubahanPenyelenggara.findMany({
      where,
      include: {
        penyelenggara: { select: { id: true, nama: true } },
        pengaju: { select: { id: true, nama: true, email: true } },
        verifikator: { select: { id: true, nama: true, email: true } },
      },
      orderBy: { dibuatPada: "desc" },
    });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil pengajuan perubahan penyelenggara" },
      { status: 500 },
    );
  }
}
