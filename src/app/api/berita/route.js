import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import {
  STATUS_BERITA,
  parsePagination,
  slugifyBerita,
  validateCreateBerita,
} from "@/lib/berita/validation";
import { AUTHOR_SELECT, generateUniqueSlug } from "@/lib/berita/service";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function isAdminRole(user) {
  return user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";
}

// GET /api/berita
// Publik: hanya berita PUBLISH, mendukung pagination (?page & ?limit).
// ADMIN_EVENT / SUPER_ADMIN: hanya berita miliknya sendiri (semua status),
// dengan filter status opsional (?status=DRAFT|PUBLISH).
export async function GET(request) {
  const user = getAuthUser(request);
  const admin = isAdminRole(user);

  const { searchParams } = new URL(request.url);
  const { page, limit, skip } = parsePagination(searchParams);
  const statusParam = searchParams.get("status");

  const where = {};

  if (admin) {
    where.dibuatOleh = user.id;
    if (statusParam) {
      if (!STATUS_BERITA.includes(statusParam)) {
        return badRequest(
          `status harus salah satu dari ${STATUS_BERITA.join(", ")}`,
        );
      }
      where.status = statusParam;
    }
  } else {
    where.status = "PUBLISH";
  }

  try {
    const [total, data] = await prisma.$transaction([
      prisma.berita.count({ where }),
      prisma.berita.findMany({
        where,
        include: { penulis: { select: AUTHOR_SELECT } },
        orderBy: admin
          ? { dibuatPada: "desc" }
          : [{ diterbitkanPada: { sort: "desc", nulls: "last" } }, { dibuatPada: "desc" }],
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil data berita" },
      { status: 500 },
    );
  }
}

// POST /api/berita: SUPER_ADMIN & ADMIN_EVENT membuat berita baru.
export async function POST(request) {
  const { user, response } = requireRole(request, [
    "SUPER_ADMIN",
    "ADMIN_EVENT",
  ]);
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { data, error } = validateCreateBerita(body);
  if (error) return badRequest(error);

  try {
    let slug;
    if (data.slug) {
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
      slug = data.slug;
    } else {
      const base = slugifyBerita(data.judul);
      if (!base) return badRequest("judul tidak dapat dijadikan slug");
      slug = await generateUniqueSlug(base);
    }

    const status = data.status ?? "DRAFT";

    const berita = await prisma.berita.create({
      data: {
        dibuatOleh: user.id,
        judul: data.judul,
        slug,
        gambar: data.gambar ?? null,
        isi: data.isi,
        status,
        diterbitkanPada: status === "PUBLISH" ? new Date() : null,
      },
      include: { penulis: { select: AUTHOR_SELECT } },
    });

    return NextResponse.json(berita, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat berita" },
      { status: 500 },
    );
  }
}
