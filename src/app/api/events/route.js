import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";

async function resolveKategori(kategoriEventId, subKategoriEventId) {
  if (kategoriEventId == null && subKategoriEventId == null) {
    return { data: {} };
  }
  if (typeof kategoriEventId !== "string" || !kategoriEventId.trim()) {
    return { error: "kategoriEventId tidak valid" };
  }
  const kategori = await prisma.kategoriEvent.findUnique({
    where: { id: kategoriEventId.trim() },
    select: { id: true },
  });
  if (!kategori) return { error: "Kategori event tidak ditemukan" };

  let subId = null;
  if (subKategoriEventId != null) {
    subId = Number(subKategoriEventId);
    if (!Number.isInteger(subId) || subId <= 0) {
      return { error: "subKategoriEventId tidak valid" };
    }
    const sub = await prisma.subKategoriEvent.findUnique({
      where: { id: subId },
      select: { id: true, kategoriEventId: true },
    });
    if (!sub) return { error: "Sub kategori tidak ditemukan" };
    if (sub.kategoriEventId !== kategoriEventId.trim()) {
      return { error: "Sub kategori tidak sesuai dengan kategori event" };
    }
  }

  return {
    data: {
      kategoriEventId: kategoriEventId.trim(),
      subKategoriEventId: subId,
    },
  };
}

// Validasi input array teks (bullet)
function parseStringArray(value, field, { maxItems = 20, maxLen = 200 } = {}) {
  if (value === undefined) return { value: undefined };
  if (value === null) return { value: [] };
  if (!Array.isArray(value)) return { error: `${field} harus berupa array` };
  if (value.length > maxItems) return { error: `${field} maksimal ${maxItems} item` };
  const items = value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0);
  if (items.some((item) => item.length > maxLen)) {
    return { error: `setiap item ${field} maksimal ${maxLen} karakter` };
  }
  return { value: items };
}

function parseBenefit(value) {
  return parseStringArray(value, "benefit");
}

function parseSyaratKetentuan(value) {
  return parseStringArray(value, "syaratKetentuan", { maxItems: 30, maxLen: 500 });
}

export async function GET(request) {
  const user = getAuthUser(request);
  const isAdmin =
    user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";
  const where = isAdmin ? {} : { status: "PUBLISH", visibilitas: "PUBLIK" };

  try {
    const events = await prisma.event.findMany({
      where,
      include: {
        kategoriEvent: { select: { id: true, label: true } },
        subKategoriEvent: { select: { id: true, label: true } },
      },
      orderBy: { mulaiPada: "desc" },
    });
    return NextResponse.json(
      events.length == 0 ? { message: "Data Events Kosong" } : events,
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil event" },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  try {
    const body = await request.json();
    const {
      nama,
      poster,
      lokasi,
      googleMapsLink,
      kota,
      deskripsi,
      syaratKetentuan,
      benefit,
      mulaiPada,
      selesaiPada,
      visibilitas,
      status,
      kategoriEventId,
      subKategoriEventId,
    } = body ?? {};

    if (!nama || !mulaiPada) {
      return NextResponse.json(
        { error: "nama dan mulaiPada wajib diisi" },
        { status: 400 },
      );
    }

    const pengguna = await prisma.pengguna.findUnique({
      where: { id: user.id },
    });
    if (!pengguna?.penyelenggaraId) {
      return NextResponse.json(
        { error: "Akun admin belum terhubung ke penyelenggara" },
        { status: 400 },
      );
    }

    const { data: kategoriData, error: kategoriError } = await resolveKategori(
      kategoriEventId,
      subKategoriEventId,
    );
    if (kategoriError) {
      return NextResponse.json({ error: kategoriError }, { status: 400 });
    }

        const { value: benefitValue, error: benefitError } = parseBenefit(benefit);
    if (benefitError) {
      return NextResponse.json({ error: benefitError }, { status: 400 });
    }
    const { value: syaratValue, error: syaratError } = parseSyaratKetentuan(syaratKetentuan);
    if (syaratError) {
      return NextResponse.json({ error: syaratError }, { status: 400 });
    }

    const initialStatus = status ?? "DRAFT";
    if (initialStatus === "DIHAPUS") {
      return NextResponse.json(
        { error: "Status event tidak valid" },
        { status: 400 },
      );
    }

    const event = await prisma.event.create({
      data: {
        penyelenggaraId: pengguna.penyelenggaraId,
        nama,
        poster: poster ?? null,
        lokasi: lokasi ?? null,
        googleMapsLink: googleMapsLink ?? null,
        kota: kota ?? null,
        deskripsi: deskripsi ?? null,
        ...(syaratValue !== undefined ? { syaratKetentuan: syaratValue } : {}),
        ...(benefitValue !== undefined ? { benefit: benefitValue } : {}),
        mulaiPada: new Date(mulaiPada),
        selesaiPada: selesaiPada ? new Date(selesaiPada) : null,
        visibilitas: visibilitas ?? "PUBLIK",
        status: initialStatus,
        ...kategoriData,
      },
      include: {
        kategoriEvent: { select: { id: true, label: true } },
        subKategoriEvent: { select: { id: true, label: true } },
      },
    });

    return NextResponse.json(event, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: "Gagal membuat event" }, { status: 500 });
  }
}
