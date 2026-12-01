import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import {
  parseId,
  validateCreateKodePromo,
} from "@/lib/kodePromo/validation";
import { ensureOwnedEventId } from "@/lib/kodePromo/service";

const EVENT_SELECT = { id: true, nama: true, status: true, visibilitas: true };

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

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
    where.aktif = true;
    where.event = { ...(where.event || {}), status: "PUBLISH", visibilitas: "PUBLIK" };
  }

  try {
    const data = await prisma.kodePromo.findMany({
      where,
      include: { event: { select: EVENT_SELECT } },
      orderBy: { id: "asc" },
    });

    return NextResponse.json(
      data.length === 0 ? { message: "Data kode promo kosong" } : data,
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil kode promo" },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { data, error } = validateCreateKodePromo(body);
  if (error) return badRequest(error);

  try {
    const owned = await ensureOwnedEventId(user, data.eventId);
    if (owned.error) {
      return NextResponse.json(
        { error: owned.error },
        { status: owned.status },
      );
    }

    const promo = await prisma.kodePromo.create({
      data,
      include: { event: { select: EVENT_SELECT } },
    });

    return NextResponse.json(promo, { status: 201 });
  } catch (err) {
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "Kode promo sudah terdaftar pada event ini" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Gagal membuat kode promo" },
      { status: 500 },
    );
  }
}
