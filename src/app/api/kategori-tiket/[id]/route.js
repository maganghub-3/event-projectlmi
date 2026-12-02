import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import { sumTiketTerjual } from "@/lib/pesanan/repository";
import {
  parseId,
  validateUpdateKategoriTiket,
} from "@/lib/kategoriTiket/validation";
import {
  countItemPesanan,
  deleteKategoriTiket,
  findOwnedEvent,
} from "@/lib/kategoriTiket/service";

const EVENT_SELECT = { id: true, nama: true, status: true, visibilitas: true };

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

// Mengambil kategori sekaligus informasi event untuk pengecekan kepemilikan.
function findKategori(id) {
  return prisma.kategoriTiket.findUnique({
    where: { id },
    select: {
      id: true,
      eventId: true,
      harga: true,
      kuota: true,
      jadwalPada: true,
      penjualanMulai: true,
      penjualanSelesai: true,
      event: { select: { penyelenggaraId: true } },
    },
  });
}

async function isOwner(user, penyelenggaraId) {
  const pengguna = await prisma.pengguna.findUnique({
    where: { id: user.id },
    select: { penyelenggaraId: true },
  });
  if (!pengguna?.penyelenggaraId) {
    return { error: "Akun admin belum terhubung ke penyelenggara", status: 400 };
  }
  if (pengguna.penyelenggaraId !== penyelenggaraId) {
    return { error: "Akses ditolak", status: 403 };
  }
  return {};
}

// GET /api/kategori-tiket/[id]: detail satu kategori tiket
export async function GET(request, context) {
  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID kategori tiket tidak valid");

  const user = getAuthUser(request);
  const isAdmin =
    user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";

  try {
    const kategori = await prisma.kategoriTiket.findUnique({
      where: { id },
      include: { event: { select: EVENT_SELECT }, paketBundling: true },
    });
    if (
      !kategori ||
      (!isAdmin &&
        (kategori.event?.status !== "PUBLISH" ||
          kategori.event?.visibilitas !== "PUBLIK"))
    ) {
      return NextResponse.json(
        { error: "Kategori tiket tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(kategori);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil kategori tiket" },
      { status: 500 },
    );
  }
}

// PUT /api/kategori-tiket/[id]: memperbarui kategori tiket (pemilik event)
export async function PUT(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID kategori tiket tidak valid");

  const body = await request.json().catch(() => null);

  try {
    const existing = await findKategori(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Kategori tiket tidak ditemukan" },
        { status: 404 },
      );
    }

    const owner = await isOwner(user, existing.event.penyelenggaraId);
    if (owner.error) {
      return NextResponse.json(
        { error: owner.error },
        { status: owner.status },
      );
    }

    const { data, error } = validateUpdateKategoriTiket(body, existing);
    if (error) return badRequest(error);

    // Memindahkan kategori ke event lain hanya boleh jika belum ada
    // pesanan/tiket yang memakainya.
    if (data.eventId !== undefined && data.eventId !== existing.eventId) {
      const jumlahItem = await countItemPesanan(id);
      if (jumlahItem > 0) {
        return NextResponse.json(
          {
            error:
              "Kategori tiket tidak dapat dipindahkan karena sudah memiliki pesanan/tiket",
          },
          { status: 409 },
        );
      }

      const owned = await findOwnedEvent(user, data.eventId);
      if (owned.error) {
        return NextResponse.json(
          { error: owned.error },
          { status: owned.status },
        );
      }
    }

    // Kuota tidak boleh lebih kecil dari tiket yang sudah terjual agar
    // pesanan/tiket yang sudah ada tetap valid.
    if (data.kuota !== undefined) {
      const sudahTerjual = await sumTiketTerjual(id);
      if (data.kuota < sudahTerjual) {
        return NextResponse.json(
          {
            error: `kuota tidak boleh kurang dari jumlah tiket terjual (${sudahTerjual})`,
          },
          { status: 409 },
        );
      }
    }

    const kategori = await prisma.kategoriTiket.update({
      where: { id },
      data,
      include: { event: { select: EVENT_SELECT }, paketBundling: true },
    });
    return NextResponse.json(kategori);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui kategori tiket" },
      { status: 500 },
    );
  }
}

export const PATCH = PUT;

// DELETE /api/kategori-tiket/[id]: menghapus kategori tiket (pemilik event)
export async function DELETE(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID kategori tiket tidak valid");

  try {
    const existing = await findKategori(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Kategori tiket tidak ditemukan" },
        { status: 404 },
      );
    }

    const owner = await isOwner(user, existing.event.penyelenggaraId);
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
            "Kategori tiket tidak dapat dihapus karena sudah memiliki pesanan/tiket",
        },
        { status: 409 },
      );
    }

    await deleteKategoriTiket(id);

    return NextResponse.json({
      message: "Kategori tiket berhasil dihapus",
      id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menghapus kategori tiket" },
      { status: 500 },
    );
  }
}
