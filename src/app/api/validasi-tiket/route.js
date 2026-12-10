import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { parseId } from "@/lib/tiket/helpers";

const METODE_VALIDASI = ["OTOMATIS", "MANUAL"];
const HASIL_VALIDASI = ["BERHASIL", "DITOLAK"];

const VALIDASI_INCLUDE = {
  tiket: {
    select: {
      id: true,
      kodeQr: true,
      namaPemegang: true,
      noIdentitasPemegang: true,
      status: true,
      itemPesanan: {
        select: {
          kategoriTiket: { select: { id: true, nama: true } },
          pesanan: {
            select: {
              id: true,
              nomorPesanan: true,
              event: {
                select: {
                  id: true,
                  nama: true,
                  lokasi: true,
                  mulaiPada: true,
                  status: true,
                  penyelenggaraId: true,
                },
              },
            },
          },
        },
      },
    },
  },
  pemindai: { select: { id: true, nama: true } },
};

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function readKodeQr(body) {
  for (const key of ["kodeQr", "qrCode", "kode", "code"]) {
    const value = body?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

async function getPenyelenggaraId(user) {
  const pengguna = await prisma.pengguna.findUnique({
    where: { id: user.id },
    select: { penyelenggaraId: true },
  });
  return pengguna?.penyelenggaraId ?? null;
}

// POST /api/ticket-validation: validasi tiket lewat scan QR.
// Body: { kodeQr, metode?: "OTOMATIS" | "MANUAL" }
// Mencatat ValidasiTiket, lalu menandai tiket TERPAKAI bila valid.
export async function POST(request) {
  const { user, response } = requireRole(request, [
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  const kodeQr = readKodeQr(body);
  if (!kodeQr) return badRequest("kodeQr wajib diisi");

  const metode =
    body.metode === undefined ? "OTOMATIS" : String(body.metode).trim();
  if (!METODE_VALIDASI.includes(metode)) {
    return badRequest(
      `metode harus salah satu dari ${METODE_VALIDASI.join(", ")}`,
    );
  }

  try {
    const tiket = await prisma.tiket.findUnique({
      where: { kodeQr },
      select: {
        id: true,
        status: true,
        itemPesanan: {
          select: {
            pesanan: {
              select: {
                event: {
                  select: {
                    status: true,
                    penyelenggaraId: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!tiket) {
      return NextResponse.json(
        { error: "Tiket tidak ditemukan" },
        { status: 404 },
      );
    }

    const event = tiket.itemPesanan?.pesanan?.event ?? null;

    if (user.peran === "ADMIN_EVENT") {
      const penyelenggaraId = await getPenyelenggaraId(user);
      if (!penyelenggaraId) {
        return badRequest("Akun admin belum terhubung ke penyelenggara");
      }
      if (event?.penyelenggaraId !== penyelenggaraId) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    }

    let alasan = null;
    if (tiket.status === "TERPAKAI") {
      alasan = "Tiket sudah pernah digunakan";
    } else if (tiket.status === "DIBATALKAN") {
      alasan = "Tiket telah dibatalkan";
    } else if (!event || event.status !== "PUBLISH") {
      alasan = "Event belum dipublikasikan";
    }

    if (alasan) {
      const validasi = await prisma.validasiTiket.create({
        data: {
          tiketId: tiket.id,
          dipindaiOleh: user.id,
          metode,
          hasil: "DITOLAK",
        },
        include: VALIDASI_INCLUDE,
      });
      return NextResponse.json(
        { error: alasan, data: validasi },
        { status: 409 },
      );
    }

    const { validasi, berhasil } = await prisma.$transaction(async (tx) => {
      const updated = await tx.tiket.updateMany({
        where: { id: tiket.id, status: "VALID" },
        data: { status: "TERPAKAI" },
      });
      const hasil = updated.count === 1 ? "BERHASIL" : "DITOLAK";
      const record = await tx.validasiTiket.create({
        data: {
          tiketId: tiket.id,
          dipindaiOleh: user.id,
          metode,
          hasil,
        },
        include: VALIDASI_INCLUDE,
      });
      return { validasi: record, berhasil: hasil === "BERHASIL" };
    });

    if (!berhasil) {
      return NextResponse.json(
        { error: "Tiket sudah pernah digunakan", data: validasi },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { message: "Tiket berhasil divalidasi", data: validasi },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memvalidasi tiket" },
      { status: 500 },
    );
  }
}

// GET /api/ticket-validation: riwayat validasi tiket (admin/penyelenggara).
// Query opsional: eventId, tiketId, kodeQr, hasil, page, limit.
// ADMIN_EVENT hanya melihat validasi dari event milik penyelenggaranya.
export async function GET(request) {
  const { user, response } = requireRole(request, [
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const { searchParams } = request.nextUrl;

  const eventIdParam = searchParams.get("eventId");
  const eventId = eventIdParam ? parseId(eventIdParam) : null;
  if (eventIdParam && !eventId) return badRequest("eventId tidak valid");

  const tiketIdParam = searchParams.get("tiketId");
  const tiketId = tiketIdParam ? parseId(tiketIdParam) : null;
  if (tiketIdParam && !tiketId) return badRequest("tiketId tidak valid");

  const kodeQr = searchParams.get("kodeQr")?.trim() || null;

  const hasil = searchParams.get("hasil");
  if (hasil && !HASIL_VALIDASI.includes(hasil)) {
    return badRequest("hasil tidak valid");
  }

  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit") || 20)),
  );
  const skip = (page - 1) * limit;

  try {
    const eventFilter = {};
    if (eventId) eventFilter.id = eventId;
    if (user.peran === "ADMIN_EVENT") {
      const penyelenggaraId = await getPenyelenggaraId(user);
      if (!penyelenggaraId) {
        return badRequest("Akun admin belum terhubung ke penyelenggara");
      }
      eventFilter.penyelenggaraId = penyelenggaraId;
    }

    const tiketFilter = {};
    if (kodeQr) tiketFilter.kodeQr = kodeQr;
    if (Object.keys(eventFilter).length) {
      tiketFilter.itemPesanan = { pesanan: { event: eventFilter } };
    }

    const where = {
      ...(tiketId ? { tiketId } : {}),
      ...(hasil ? { hasil } : {}),
      ...(Object.keys(tiketFilter).length ? { tiket: tiketFilter } : {}),
    };

    const [total, data] = await prisma.$transaction([
      prisma.validasiTiket.count({ where }),
      prisma.validasiTiket.findMany({
        where,
        include: VALIDASI_INCLUDE,
        orderBy: { dipindaiPada: "desc" },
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
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil riwayat validasi tiket" },
      { status: 500 },
    );
  }
}
