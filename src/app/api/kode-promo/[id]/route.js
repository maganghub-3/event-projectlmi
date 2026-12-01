import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import {
  parseId,
  validateUpdateKodePromo,
} from "@/lib/kodePromo/validation";
import {
  countPesanan,
  ensureOwnedEventId,
  findKodePromo,
} from "@/lib/kodePromo/service";

const EVENT_SELECT = { id: true, nama: true, status: true, visibilitas: true };

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET(request, context) {
  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID kode promo tidak valid");

  const user = getAuthUser(request);
  const isAdmin =
    user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";

  try {
    const promo = await prisma.kodePromo.findUnique({
      where: { id },
      include: { event: { select: EVENT_SELECT } },
    });
    if (
      !promo ||
      (!isAdmin &&
        (!promo.aktif ||
          promo.event?.status !== "PUBLISH" ||
          promo.event?.visibilitas !== "PUBLIK"))
    ) {
      return NextResponse.json(
        { error: "Kode promo tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(promo);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil kode promo" },
      { status: 500 },
    );
  }
}

export async function PUT(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID kode promo tidak valid");

  const body = await request.json().catch(() => null);

  try {
    const existing = await findKodePromo(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Kode promo tidak ditemukan" },
        { status: 404 },
      );
    }

    const owned = await ensureOwnedEventId(user, existing.eventId);
    if (owned.error) {
      return NextResponse.json(
        { error: owned.error },
        { status: owned.status },
      );
    }

    const { data, error } = validateUpdateKodePromo(body, existing);
    if (error) return badRequest(error);

    if (data.kuota !== undefined && data.kuota < existing.jumlahDipakai) {
      return NextResponse.json(
        {
          error: `kuota tidak boleh kurang dari jumlah pemakaian (${existing.jumlahDipakai})`,
        },
        { status: 409 },
      );
    }

    if (data.eventId !== undefined && data.eventId !== existing.eventId) {
      const jumlahPesanan = await countPesanan(id);
      if (jumlahPesanan > 0) {
        return NextResponse.json(
          {
            error:
              "Kode promo tidak dapat dipindahkan karena sudah digunakan pada pesanan",
          },
          { status: 409 },
        );
      }

      const newOwner = await ensureOwnedEventId(user, data.eventId);
      if (newOwner.error) {
        return NextResponse.json(
          { error: newOwner.error },
          { status: newOwner.status },
        );
      }
    }

    const promo = await prisma.kodePromo.update({
      where: { id },
      data,
      include: { event: { select: EVENT_SELECT } },
    });
    return NextResponse.json(promo);
  } catch (err) {
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "Kode promo sudah terdaftar pada event ini" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui kode promo" },
      { status: 500 },
    );
  }
}

export const PATCH = PUT;

export async function DELETE(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID kode promo tidak valid");

  try {
    const existing = await findKodePromo(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Kode promo tidak ditemukan" },
        { status: 404 },
      );
    }

    const owned = await ensureOwnedEventId(user, existing.eventId);
    if (owned.error) {
      return NextResponse.json(
        { error: owned.error },
        { status: owned.status },
      );
    }

    const jumlahPesanan = await countPesanan(id);
    if (jumlahPesanan > 0) {
      return NextResponse.json(
        {
          error:
            "Kode promo tidak dapat dihapus karena sudah digunakan pada pesanan",
        },
        { status: 409 },
      );
    }

    await prisma.kodePromo.delete({ where: { id } });

    return NextResponse.json({
      message: "Kode promo berhasil dihapus",
      id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menghapus kode promo" },
      { status: 500 },
    );
  }
}
