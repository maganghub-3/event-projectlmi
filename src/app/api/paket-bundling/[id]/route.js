import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import {
  parseId,
  validateUpdatePaketBundling,
} from "@/lib/paketBundling/validation";
import {
  countItemPesanan,
  deletePaketBundling,
  ensureOwnedKategoriTiket,
  findPaketBundling,
} from "@/lib/paketBundling/service";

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

export async function GET(request, context) {
  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID paket bundling tidak valid");

  const user = getAuthUser(request);
  const isAdmin =
    user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";

  try {
    const paket = await prisma.paketBundling.findUnique({
      where: { id },
      include: { kategoriTiket: { select: KATEGORI_SELECT } },
    });
    if (
      !paket ||
      (!isAdmin &&
        (paket.kategoriTiket?.event?.status !== "PUBLISH" ||
          paket.kategoriTiket?.event?.visibilitas !== "PUBLIK"))
    ) {
      return NextResponse.json(
        { error: "Paket bundling tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(paket);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil paket bundling" },
      { status: 500 },
    );
  }
}

export async function PUT(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID paket bundling tidak valid");

  const body = await request.json().catch(() => null);

  try {
    const existing = await findPaketBundling(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Paket bundling tidak ditemukan" },
        { status: 404 },
      );
    }

    const owner = await ensureOwnedKategoriTiket(user, existing.kategoriTiketId);
    if (owner.error) {
      return NextResponse.json(
        { error: owner.error },
        { status: owner.status },
      );
    }

    const { data, error } = validateUpdatePaketBundling(body);
    if (error) return badRequest(error);

    if (
      data.kategoriTiketId !== undefined &&
      data.kategoriTiketId !== existing.kategoriTiketId
    ) {
      const newOwner = await ensureOwnedKategoriTiket(
        user,
        data.kategoriTiketId,
      );
      if (newOwner.error) {
        return NextResponse.json(
          { error: newOwner.error },
          { status: newOwner.status },
        );
      }
    }

    const paket = await prisma.paketBundling.update({
      where: { id },
      data,
      include: { kategoriTiket: { select: KATEGORI_SELECT } },
    });
    return NextResponse.json(paket);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui paket bundling" },
      { status: 500 },
    );
  }
}

export const PATCH = PUT;

export async function DELETE(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID paket bundling tidak valid");

  try {
    const existing = await findPaketBundling(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Paket bundling tidak ditemukan" },
        { status: 404 },
      );
    }

    const owner = await ensureOwnedKategoriTiket(user, existing.kategoriTiketId);
    if (owner.error) {
      return NextResponse.json(
        { error: owner.error },
        { status: owner.status },
      );
    }

    const jumlahItem = await countItemPesanan(id);
    if (jumlahItem > 0) {
      return NextResponse.json(
        {
          error:
            "Paket bundling tidak dapat dihapus karena sudah memiliki pesanan",
        },
        { status: 409 },
      );
    }

    await deletePaketBundling(id);

    return NextResponse.json({
      message: "Paket bundling berhasil dihapus",
      id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menghapus paket bundling" },
      { status: 500 },
    );
  }
}
