import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import {
  parseId,
  validateUpdateBiayaPlatform,
} from "@/lib/biayaPlatform/validation";
import { deactivateOtherBiaya } from "@/lib/biayaPlatform/service";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

// GET /api/biaya-platform/[id]: detail biaya platform (khusus SUPER_ADMIN).
export async function GET(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID biaya platform tidak valid");

  try {
    const biaya = await prisma.biayaPlatform.findUnique({ where: { id } });
    if (!biaya) {
      return NextResponse.json(
        { error: "Biaya platform tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(biaya);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil biaya platform" },
      { status: 500 },
    );
  }
}

// PUT /api/biaya-platform/[id]: memperbarui biaya platform (SUPER_ADMIN).
export async function PUT(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID biaya platform tidak valid");

  const body = await request.json().catch(() => null);
  const { data, error } = validateUpdateBiayaPlatform(body);
  if (error) return badRequest(error);

  try {
    const existing = await prisma.biayaPlatform.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Biaya platform tidak ditemukan" },
        { status: 404 },
      );
    }

    const biaya = await prisma.$transaction(async (tx) => {
      const updated = await tx.biayaPlatform.update({
        where: { id },
        data,
      });
      // Hanya satu biaya platform yang boleh aktif: biaya aktif
      // sebelumnya otomatis dinonaktifkan.
      if (updated.aktif) {
        await deactivateOtherBiaya(tx, id);
      }
      return updated;
    });
    return NextResponse.json(biaya);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui biaya platform" },
      { status: 500 },
    );
  }
}

export const PATCH = PUT;

// DELETE /api/biaya-platform/[id]: nonaktifkan biaya platform (soft delete).
export async function DELETE(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID biaya platform tidak valid");

  try {
    const existing = await prisma.biayaPlatform.findUnique({
      where: { id },
      select: { id: true, aktif: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Biaya platform tidak ditemukan" },
        { status: 404 },
      );
    }

    if (!existing.aktif) {
      return NextResponse.json({
        message: "Biaya platform sudah nonaktif",
        id: existing.id,
      });
    }

    const biaya = await prisma.biayaPlatform.update({
      where: { id },
      data: { aktif: false },
    });

    return NextResponse.json({
      message: "Biaya platform berhasil dinonaktifkan",
      biaya,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menonaktifkan biaya platform" },
      { status: 500 },
    );
  }
}
