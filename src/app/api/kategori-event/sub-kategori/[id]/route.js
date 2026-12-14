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

export async function GET(_request, context) {
  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID sub kategori tidak valid");

  try {
    const sub = await prisma.subKategoriEvent.findUnique({
      where: { id },
      include: { kategoriEvent: { select: { id: true, label: true } } },
    });
    if (!sub) {
      return NextResponse.json(
        { error: "Sub kategori tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(sub);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil sub kategori" },
      { status: 500 },
    );
  }
}

export async function PUT(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID sub kategori tidak valid");

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");
  if (typeof body.label !== "string" || !body.label.trim()) {
    return badRequest("label wajib diisi");
  }

  try {
    const existing = await prisma.subKategoriEvent.findUnique({
      where: { id },
      select: { id: true, kategoriEventId: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Sub kategori tidak ditemukan" },
        { status: 404 },
      );
    }

    const dup = await prisma.subKategoriEvent.findFirst({
      where: {
        kategoriEventId: existing.kategoriEventId,
        label: body.label.trim(),
        NOT: { id },
      },
      select: { id: true },
    });
    if (dup) {
      return NextResponse.json(
        { error: "Sub kategori sudah ada" },
        { status: 409 },
      );
    }

    const sub = await prisma.subKategoriEvent.update({
      where: { id },
      data: { label: body.label.trim() },
    });
    return NextResponse.json(sub);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui sub kategori" },
      { status: 500 },
    );
  }
}

export const PATCH = PUT;

export async function DELETE(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID sub kategori tidak valid");

  try {
    const existing = await prisma.subKategoriEvent.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Sub kategori tidak ditemukan" },
        { status: 404 },
      );
    }

    await prisma.subKategoriEvent.delete({ where: { id } });
    return NextResponse.json({ message: "Sub kategori berhasil dihapus" });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menghapus sub kategori" },
      { status: 500 },
    );
  }
}
