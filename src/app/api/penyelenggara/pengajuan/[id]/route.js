import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(request, context) {
  const { user, response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID pengajuan tidak valid");

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  const { status, catatanAdmin } = body;
  if (!["DISETUJUI", "DITOLAK"].includes(status)) {
    return badRequest("status harus DISETUJUI atau DITOLAK");
  }

  try {
    const pengajuan = await prisma.pengajuanPerubahanPenyelenggara.findUnique({
      where: { id },
    });
    if (!pengajuan) {
      return NextResponse.json(
        { error: "Pengajuan tidak ditemukan" },
        { status: 404 },
      );
    }
    if (pengajuan.status !== "MENUNGGU") {
      return NextResponse.json(
        { error: "Pengajuan ini sudah diproses" },
        { status: 409 },
      );
    }

    if (status === "DITOLAK") {
      const updated = await prisma.pengajuanPerubahanPenyelenggara.update({
        where: { id },
        data: {
          status: "DITOLAK",
          catatanAdmin: typeof catatanAdmin === "string" ? catatanAdmin.trim() || null : null,
          diverifikasiOleh: user.id,
        },
        include: { penyelenggara: { select: { id: true, nama: true } } },
      });
      return NextResponse.json({
        message: "Pengajuan perubahan ditolak",
        pengajuan: updated,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const guard = await tx.pengajuanPerubahanPenyelenggara.updateMany({
        where: { id, status: "MENUNGGU" },
        data: {
          status: "DISETUJUI",
          catatanAdmin: typeof catatanAdmin === "string" ? catatanAdmin.trim() || null : null,
          diverifikasiOleh: user.id,
        },
      });
      if (guard.count === 0) throw new Error("ALREADY_PROCESSED");

      const dataDiajukan = pengajuan.dataDiajukan || {};
      const penyelenggara = await tx.penyelenggara.update({
        where: { id: pengajuan.penyelenggaraId },
        data: dataDiajukan,
      });

      const updatedPengajuan = await tx.pengajuanPerubahanPenyelenggara.findUnique({
        where: { id },
        include: { penyelenggara: { select: { id: true, nama: true } } },
      });
      return { penyelenggara, pengajuan: updatedPengajuan };
    });

    return NextResponse.json({
      message: "Pengajuan perubahan disetujui dan data penyelenggara diperbarui",
      ...result,
    });
  } catch (err) {
    if (err?.message === "ALREADY_PROCESSED") {
      return NextResponse.json(
        { error: "Pengajuan ini sudah diproses" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Gagal memproses pengajuan perubahan" },
      { status: 500 },
    );
  }
}
