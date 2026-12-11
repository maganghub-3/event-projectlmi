import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { validateCreatePenarikan } from "@/lib/penarikanDana/validation";
import { getSaldoDonasiTersedia } from "@/lib/penarikanDana/service";

const PENGGUNA_SELECT = { id: true, nama: true, email: true };

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function serialize(row) {
  return { ...row, jumlah: row.jumlah?.toString?.() ?? row.jumlah };
}

// GET /api/penarikan-donasi: riwayat pencairan donasi & saldo donasi.
// Hanya SUPER_ADMIN; donasi tidak dapat diakses/ditarik oleh ADMIN_EVENT.
export async function GET(request) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  try {
    const [data, saldoTersedia] = await Promise.all([
      prisma.penarikanDonasi.findMany({
        include: { pengguna: { select: PENGGUNA_SELECT } },
        orderBy: { diajukanPada: "desc" },
      }),
      getSaldoDonasiTersedia(),
    ]);

    return NextResponse.json({
      data: data.map(serialize),
      saldoTersedia,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil data penarikan donasi" },
      { status: 500 },
    );
  }
}

// POST /api/penarikan-donasi: SUPER_ADMIN mengajukan pencairan donasi.
export async function POST(request) {
  const { user, response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { data, error } = validateCreatePenarikan(body);
  if (error) return badRequest(error);

  try {
    const saldoTersedia = await getSaldoDonasiTersedia();
    if (data.jumlah > saldoTersedia) {
      return badRequest(
        `Saldo donasi tidak mencukupi. Saldo tersedia: ${saldoTersedia}`,
      );
    }

    const created = await prisma.penarikanDonasi.create({
      data: {
        ...data,
        diajukanOleh: user.id,
      },
      include: { pengguna: { select: PENGGUNA_SELECT } },
    });

    return NextResponse.json(serialize(created), { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat penarikan donasi" },
      { status: 500 },
    );
  }
}
