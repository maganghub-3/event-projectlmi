import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET(_request, context) {
  const { id } = await context.params;
  try {
    const kategori = await prisma.kategoriEvent.findUnique({
      where: { id },
      include: { subKategori: { orderBy: { id: "asc" } } },
    });
    if (!kategori) {
      return NextResponse.json(
        { error: "Kategori event tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(kategori);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil kategori event" },
      { status: 500 },
    );
  }
}

export async function PUT(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  if (typeof body.label !== "string" || !body.label.trim()) {
    return badRequest("label wajib diisi");
  }

  try {
    const existing = await prisma.kategoriEvent.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Kategori event tidak ditemukan" },
        { status: 404 },
      );
    }

    const kategori = await prisma.kategoriEvent.update({
      where: { id },
      data: { label: body.label.trim() },
    });
    return NextResponse.json(kategori);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui kategori event" },
      { status: 500 },
    );
  }
}

export const PATCH = PUT;

export async function DELETE(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const { id } = await context.params;
  try {
    const existing = await prisma.kategoriEvent.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Kategori event tidak ditemukan" },
        { status: 404 },
      );
    }

    await prisma.kategoriEvent.delete({ where: { id } });
    return NextResponse.json({ message: "Kategori event berhasil dihapus" });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menghapus kategori event" },
      { status: 500 },
    );
  }
}
