import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import {
  parseId,
  STATUS_PENARIKAN,
  validateStatusTransition,
} from "@/lib/penarikanDana/validation";
import { getSaldoTersedia } from "@/lib/penarikanDana/service";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function serialize(row) {
  return { ...row, jumlah: row.jumlah?.toString?.() ?? row.jumlah };
}

export async function GET(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID penarikan dana tidak valid");

  try {
    const row = await prisma.penarikanDana.findUnique({
      where: { id },
      include: { penyelenggara: { select: { id: true, nama: true } } },
    });
    if (!row) {
      return NextResponse.json(
        { error: "Penarikan dana tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(serialize(row));
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil penarikan dana" },
      { status: 500 },
    );
  }
}

export async function PATCH(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID penarikan dana tidak valid");

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");
  if (typeof body.status !== "string" || !STATUS_PENARIKAN.includes(body.status)) {
    return badRequest(
      `status harus salah satu dari ${STATUS_PENARIKAN.join(", ")}`,
    );
  }

  try {
    const existing = await prisma.penarikanDana.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Penarikan dana tidak ditemukan" },
        { status: 404 },
      );
    }

    const transitionError = validateStatusTransition(existing.status, body.status);
    if (transitionError) return badRequest(transitionError);

    if (body.status === "DISETUJUI") {
      const saldoTersedia = await getSaldoTersedia(
        existing.penyelenggaraId,
        existing.id,
      );
      if (Number(existing.jumlah) > saldoTersedia) {
        return badRequest(
          `Saldo tidak mencukupi untuk menyetujui. Saldo tersedia: ${saldoTersedia}`,
        );
      }
    }

    const updated = await prisma.penarikanDana.update({
      where: { id },
      data: { status: body.status },
    });
    return NextResponse.json(serialize(updated));
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui status penarikan dana" },
      { status: 500 },
    );
  }
}
