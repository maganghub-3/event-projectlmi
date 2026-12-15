import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import {
  validateCreatePenarikan,
  validateRekeningPenyelenggara,
} from "@/lib/penarikanDana/validation";
import {
  getAdminPenyelenggaraId,
  getSaldoTersedia,
} from "@/lib/penarikanDana/service";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function serialize(row) {
  return { ...row, jumlah: row.jumlah?.toString?.() ?? row.jumlah };
}

export async function GET(request) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  try {
    const penyelenggaraId = await getAdminPenyelenggaraId(user.id);
    if (!penyelenggaraId) {
      return badRequest("Akun admin belum terhubung ke penyelenggara");
    }

    const data = await prisma.penarikanDana.findMany({
      where: { penyelenggaraId },
      orderBy: { diajukanPada: "desc" },
    });

    return NextResponse.json(data.map(serialize));
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil data penarikan dana" },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { data, error } = validateCreatePenarikan(body);
  if (error) return badRequest(error);

  try {
    const penyelenggaraId = await getAdminPenyelenggaraId(user.id);
    if (!penyelenggaraId) {
      return badRequest("Akun admin belum terhubung ke penyelenggara");
    }

    const penyelenggara = await prisma.penyelenggara.findUnique({
      where: { id: penyelenggaraId },
      select: {
        namaBank: true,
        nomorRekening: true,
        namaPemilikRekening: true,
      },
    });
    const rekeningError = validateRekeningPenyelenggara(penyelenggara);
    if (rekeningError) return badRequest(rekeningError);

    const saldoTersedia = await getSaldoTersedia(penyelenggaraId);
    if (data.jumlah > saldoTersedia) {
      return badRequest(
        `Saldo tidak mencukupi. Saldo tersedia: ${saldoTersedia}`,
      );
    }

    const created = await prisma.penarikanDana.create({
      data: {
        penyelenggaraId,
        jumlah: data.jumlah,
        namaBank: penyelenggara.namaBank.trim(),
        nomorRekening: penyelenggara.nomorRekening.trim(),
        namaPemilikRekening: penyelenggara.namaPemilikRekening.trim(),
      },
    });

    return NextResponse.json(serialize(created), { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat penarikan dana" },
      { status: 500 },
    );
  }
}
