import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import {
  parseId,
  validateCreatePaketBundling,
} from "@/lib/paketBundling/validation";
import { ensureOwnedKategoriTiket } from "@/lib/paketBundling/service";

const EVENT_SELECT = { id: true, nama: true, status: true, visibilitas: true };

const KATEGORI_SELECT = {
  id: true,
  nama: true,
  harga: true,
  kuota: true,
  eventId: true,
  event: { select: EVENT_SELECT },
};

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET(request) {
  const params = request.nextUrl.searchParams;
  const kategoriTiketIdParam = params.get("kategoriTiketId");
  const eventIdParam = params.get("eventId");
  const user = getAuthUser(request);
  const isAdmin =
    user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";
  const where = {};

  if (kategoriTiketIdParam !== null) {
    const kategoriTiketId = parseId(kategoriTiketIdParam);
    if (!kategoriTiketId) return badRequest("kategoriTiketId tidak valid");
    where.kategoriTiketId = kategoriTiketId;
  }

  if (eventIdParam !== null) {
    const eventId = parseId(eventIdParam);
    if (!eventId) return badRequest("eventId tidak valid");
    where.kategoriTiket = { ...(where.kategoriTiket || {}), eventId };
  }

  if (!isAdmin) {
    where.kategoriTiket = {
      ...(where.kategoriTiket || {}),
      event: { status: "PUBLISH", visibilitas: "PUBLIK" },
    };
  }

  try {
    const data = await prisma.paketBundling.findMany({
      where,
      include: { kategoriTiket: { select: KATEGORI_SELECT } },
      orderBy: { id: "asc" },
    });

    return NextResponse.json(
      data.length === 0 ? { message: "Data paket bundling kosong" } : data,
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil paket bundling" },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { data, error } = validateCreatePaketBundling(body);
  if (error) return badRequest(error);

  try {
    const owned = await ensureOwnedKategoriTiket(user, data.kategoriTiketId);
    if (owned.error) {
      return NextResponse.json(
        { error: owned.error },
        { status: owned.status },
      );
    }

    const paket = await prisma.paketBundling.create({
      data,
      include: { kategoriTiket: { select: KATEGORI_SELECT } },
    });

    return NextResponse.json(paket, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat paket bundling" },
      { status: 500 },
    );
  }
}
