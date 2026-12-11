import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import {
  parseId,
  STATUS_PENARIKAN,
  validateStatusTransition,
} from "@/lib/penarikanDana/validation";
import { getSaldoDonasiTersedia } from "@/lib/penarikanDana/service";

const PENGGUNA_SELECT = { id: true, nama: true, email: true };

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function serialize(row) {
  return { ...row, jumlah: row.jumlah?.toString?.() ?? row.jumlah };
}

// GET /api/penarikan-donasi/[id]: detail pencairan donasi (SUPER_ADMIN).
export async function GET(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID penarikan donasi tidak valid");

  try {
    const row = await prisma.penarikanDonasi.findUnique({
      where: { id },
      include: { pengguna: { select: PENGGUNA_SELECT } },
    });
    if (!row) {
      return NextResponse.json(
        { error: "Penarikan donasi tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(serialize(row));
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil penarikan donasi" },
      { status: 500 },
    );
  }
}

// PATCH /api/penarikan-donasi/[id]: ubah status pencairan donasi.
export async function PATCH(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID penarikan donasi tidak valid");

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");
  if (
    typeof body.status !== "string" ||
    !STATUS_PENARIKAN.includes(body.status)
  ) {
    return badRequest(
      `status harus salah satu dari ${STATUS_PENARIKAN.join(", ")}`,
    );
  }

  try {
    const existing = await prisma.penarikanDonasi.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Penarikan donasi tidak ditemukan" },
        { status: 404 },
      );
    }

    const transitionError = validateStatusTransition(
      existing.status,
      body.status,
    );
    if (transitionError) return badRequest(transitionError);

    if (body.status === "DISETUJUI") {
      const saldoTersedia = await getSaldoDonasiTersedia(existing.id);
      if (Number(existing.jumlah) > saldoTersedia) {
        return badRequest(
          `Saldo donasi tidak mencukupi untuk menyetujui. Saldo tersedia: ${saldoTersedia}`,
        );
      }
    }

    const updated = await prisma.penarikanDonasi.update({
      where: { id },
      data: { status: body.status },
      include: { pengguna: { select: PENGGUNA_SELECT } },
    });
    return NextResponse.json(serialize(updated));
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui status penarikan donasi" },
      { status: 500 },
    );
  }
}
