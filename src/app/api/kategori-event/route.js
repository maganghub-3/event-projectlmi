import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET() {
  try {
    const data = await prisma.kategoriEvent.findMany({
      include: { subKategori: { orderBy: { id: "asc" } } },
      orderBy: { label: "asc" },
    });
    return NextResponse.json(
      data.length === 0 ? { message: "Data kategori event kosong" } : data,
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil kategori event" },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  const { id, label } = body;
  if (typeof id !== "string" || !id.trim()) {
    return badRequest("id wajib diisi");
  }
  if (!/^[a-z0-9-]+$/.test(id.trim())) {
    return badRequest("id hanya boleh huruf kecil, angka, dan tanda hubung");
  }
  if (typeof label !== "string" || !label.trim()) {
    return badRequest("label wajib diisi");
  }

  try {
    const existing = await prisma.kategoriEvent.findUnique({
      where: { id: id.trim() },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Kategori event sudah ada" },
        { status: 409 },
      );
    }

    const kategori = await prisma.kategoriEvent.create({
      data: { id: id.trim(), label: label.trim() },
    });
    return NextResponse.json(kategori, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat kategori event" },
      { status: 500 },
    );
  }
}
