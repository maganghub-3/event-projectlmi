import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { validateCreateBiayaPlatform } from "@/lib/biayaPlatform/validation";
import { deactivateOtherBiaya } from "@/lib/biayaPlatform/service";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

// GET /api/biaya-platform: daftar biaya platform (khusus SUPER_ADMIN).
// Mendukung filter opsional ?aktif=true|false.
export async function GET(request) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const aktifParam = request.nextUrl.searchParams.get("aktif");
  if (aktifParam !== null && aktifParam !== "true" && aktifParam !== "false") {
    return badRequest("aktif harus true atau false");
  }

  const where = {};
  if (aktifParam !== null) {
    where.aktif = aktifParam === "true";
  }

  try {
    const data = await prisma.biayaPlatform.findMany({
      where,
      orderBy: { id: "asc" },
    });

    return NextResponse.json(
      data.length === 0 ? { message: "Data biaya platform kosong" } : data,
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil biaya platform" },
      { status: 500 },
    );
  }
}

// POST /api/biaya-platform: membuat biaya platform baru (SUPER_ADMIN).
export async function POST(request) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { data, error } = validateCreateBiayaPlatform(body);
  if (error) return badRequest(error);

  try {
    const biaya = await prisma.$transaction(async (tx) => {
      const created = await tx.biayaPlatform.create({ data });
      // Hanya satu biaya platform yang boleh aktif
      if (created.aktif) {
        await deactivateOtherBiaya(tx, created.id);
      }
      return created;
    });
    return NextResponse.json(biaya, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat biaya platform" },
      { status: 500 },
    );
  }
}
