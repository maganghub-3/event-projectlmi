import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import {
  parseId,
  validateCreateKategoriTiket,
} from "@/lib/kategoriTiket/validation";
import { findOwnedEvent } from "@/lib/kategoriTiket/service";

const EVENT_SELECT = { id: true, nama: true, status: true, visibilitas: true };

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

// GET /api/kategori-tiket: daftar kategori tiket, opsional filter ?eventId=
export async function GET(request) {
  const eventIdParam = request.nextUrl.searchParams.get("eventId");
  const user = getAuthUser(request);
  const isAdmin =
    user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";
  const where = {};

  if (eventIdParam !== null) {
    const eventId = parseId(eventIdParam);
    if (!eventId) return badRequest("eventId tidak valid");
    where.eventId = eventId;
  }

  if (!isAdmin) {
    where.event = { ...(where.event || {}), status: "PUBLISH", visibilitas: "PUBLIK" };
  }

  try {
    const data = await prisma.kategoriTiket.findMany({
      where,
      include: { event: { select: EVENT_SELECT }, paketBundling: true },
      orderBy: { id: "asc" },
    });

    return NextResponse.json(
      data.length === 0 ? { message: "Data kategori tiket kosong" } : data,
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil kategori tiket" },
      { status: 500 },
    );
  }
}

// POST /api/kategori-tiket: membuat kategori tiket (khusus ADMIN_EVENT)
export async function POST(request) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { data, error } = validateCreateKategoriTiket(body);
  if (error) return badRequest(error);

  try {
    const owned = await findOwnedEvent(user, data.eventId);
    if (owned.error) {
      return NextResponse.json(
        { error: owned.error },
        { status: owned.status },
      );
    }

    const kategori = await prisma.kategoriTiket.create({
      data,
      include: { event: { select: EVENT_SELECT }, paketBundling: true },
    });

    return NextResponse.json(kategori, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat kategori tiket" },
      { status: 500 },
    );
  }
}
