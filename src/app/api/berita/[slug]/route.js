import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import { validateUpdateBerita } from "@/lib/berita/validation";
import { AUTHOR_SELECT } from "@/lib/berita/service";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function isAdminRole(user) {
  return user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";
}

async function findBerita(slug) {
  return prisma.berita.findUnique({
    where: { slug },
    include: { penulis: { select: AUTHOR_SELECT } },
  });
}

// GET /api/berita/[slug]: detail berita menggunakan slug.
// Publik hanya bisa melihat berita PUBLISH. Pemilik (ADMIN_EVENT/SUPER_ADMIN)
// bisa melihat beritanya sendiri walau masih DRAFT.
export async function GET(request, context) {
  const user = getAuthUser(request);
  const admin = isAdminRole(user);
  const { slug } = await context.params;

  if (!slug) return badRequest("Slug berita tidak valid");

  try {
    const berita = await findBerita(slug);
    if (!berita) {
      return NextResponse.json(
        { error: "Berita tidak ditemukan" },
        { status: 404 },
      );
    }

    const isOwner = admin && berita.dibuatOleh === user.id;
    if (!isOwner && berita.status !== "PUBLISH") {
      return NextResponse.json(
        { error: "Berita tidak ditemukan" },
        { status: 404 },
      );
    }

    return NextResponse.json(berita);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil berita" },
      { status: 500 },
    );
  }
}

// PATCH /api/berita/[slug]: pemilik berita (SUPER_ADMIN / ADMIN_EVENT) saja.
export async function PATCH(request, context) {
  const { user, response } = requireRole(request, [
    "SUPER_ADMIN",
    "ADMIN_EVENT",
  ]);
  if (response) return response;

  const { slug } = await context.params;
  if (!slug) return badRequest("Slug berita tidak valid");

  const body = await request.json().catch(() => null);
  const { data, error } = validateUpdateBerita(body);
  if (error) return badRequest(error);

  try {
    const existing = await prisma.berita.findUnique({
      where: { slug },
      select: { id: true, dibuatOleh: true, status: true, slug: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Berita tidak ditemukan" },
        { status: 404 },
      );
    }
    if (existing.dibuatOleh !== user.id) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    if (data.slug && data.slug !== existing.slug) {
      const taken = await prisma.berita.findUnique({
        where: { slug: data.slug },
        select: { id: true },
      });
      if (taken) {
        return NextResponse.json(
          { error: "Slug sudah digunakan, silakan pilih slug lain" },
          { status: 409 },
        );
      }
    }

    const updateData = { ...data };
    if (data.status && data.status !== existing.status) {
      updateData.diterbitkanPada =
        data.status === "PUBLISH" ? new Date() : null;
    }

    const berita = await prisma.berita.update({
      where: { id: existing.id },
      data: updateData,
      include: { penulis: { select: AUTHOR_SELECT } },
    });

    return NextResponse.json(berita);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui berita" },
      { status: 500 },
    );
  }
}

// DELETE /api/berita/[slug]: pemilik berita (SUPER_ADMIN / ADMIN_EVENT) saja.
export async function DELETE(request, context) {
  const { user, response } = requireRole(request, [
    "SUPER_ADMIN",
    "ADMIN_EVENT",
  ]);
  if (response) return response;

  const { slug } = await context.params;
  if (!slug) return badRequest("Slug berita tidak valid");

  try {
    const existing = await prisma.berita.findUnique({
      where: { slug },
      select: { id: true, dibuatOleh: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Berita tidak ditemukan" },
        { status: 404 },
      );
    }
    if (existing.dibuatOleh !== user.id) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    await prisma.berita.delete({ where: { id: existing.id } });

    return NextResponse.json({
      message: "Berita berhasil dihapus",
      id: existing.id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menghapus berita" },
      { status: 500 },
    );
  }
}
