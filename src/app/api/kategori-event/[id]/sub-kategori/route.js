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
      select: { id: true },
    });
    if (!kategori) {
      return NextResponse.json(
        { error: "Kategori event tidak ditemukan" },
        { status: 404 },
      );
    }
    const data = await prisma.subKategoriEvent.findMany({
      where: { kategoriEventId: id },
      orderBy: { id: "asc" },
    });
    return NextResponse.json(
      data.length === 0 ? { message: "Data sub kategori kosong" } : data,
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil sub kategori" },
      { status: 500 },
    );
  }
}

export async function POST(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  if (typeof body.label !== "string" || !body.label.trim()) {
    return badRequest("label wajib diisi");
  }

  try {
    const kategori = await prisma.kategoriEvent.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!kategori) {
      return NextResponse.json(
        { error: "Kategori event tidak ditemukan" },
        { status: 404 },
      );
    }

    const exists = await prisma.subKategoriEvent.findFirst({
      where: { kategoriEventId: id, label: body.label.trim() },
      select: { id: true },
    });
    if (exists) {
      return NextResponse.json(
        { error: "Sub kategori sudah ada" },
        { status: 409 },
      );
    }

    const sub = await prisma.subKategoriEvent.create({
      data: { kategoriEventId: id, label: body.label.trim() },
    });
    return NextResponse.json(sub, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat sub kategori" },
      { status: 500 },
    );
  }
}
