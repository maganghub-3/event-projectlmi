import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";

// helper function
const VISIBILITAS = ["PUBLIK", "PRIVAT"];
const STATUS = ["DRAFT", "PUBLISH", "DIHAPUS"];
const STRING_FIELDS = [
  "nama",
  "poster",
  "lokasi",
  "googleMapsLink",
  "kota",
  "deskripsi",
];

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

//Validasi input array teks (bullet)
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

async function resolveKategoriPatch(body, existing) {
  const hasKategori = Object.prototype.hasOwnProperty.call(
    body,
    "kategoriEventId",
  );
  const hasSub = Object.prototype.hasOwnProperty.call(
    body,
    "subKategoriEventId",
  );
  if (!hasKategori && !hasSub) return { data: {} };

  let kategoriEventId = hasKategori
    ? body.kategoriEventId
    : existing.kategoriEventId;
  let subKategoriEventId = hasSub
    ? body.subKategoriEventId
    : existing.subKategoriEventId;

  if (kategoriEventId === null) {
    return { data: { kategoriEventId: null, subKategoriEventId: null } };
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
  if (subKategoriEventId !== null && subKategoriEventId !== undefined) {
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

function validateBody(body) {
  const data = {};
  for (const field of [
    ...STRING_FIELDS,
    "mulaiPada",
    "selesaiPada",
    "visibilitas",
    "status",
  ]) {
    if (body[field] !== undefined) data[field] = body[field];
  }
  const hasKategori =
    Object.prototype.hasOwnProperty.call(body, "kategoriEventId") ||
    Object.prototype.hasOwnProperty.call(body, "subKategoriEventId");
  const hasBenefit = Object.prototype.hasOwnProperty.call(body, "benefit");
  const hasSyarat = Object.prototype.hasOwnProperty.call(body, "syaratKetentuan");
  if (Object.keys(data).length === 0 && !hasKategori && !hasBenefit && !hasSyarat)
    return { error: "Tidak ada data yang diperbarui" };

  for (const field of STRING_FIELDS) {
    if (!(field in data)) continue;
    const value = data[field];
    if (field === "nama") {
      if (typeof value !== "string" || !value.trim())
        return { error: "nama wajib berupa teks" };
      data.nama = value.trim();
    } else if (value !== null && typeof value !== "string") {
      return { error: `${field} harus berupa teks atau null` };
    }
  }

  for (const field of ["mulaiPada", "selesaiPada"]) {
    if (!(field in data)) continue;
    if (field === "selesaiPada" && data[field] === null) continue;
    const date = new Date(data[field]);
    if (data[field] == null || Number.isNaN(date.getTime()))
      return { error: `${field} tidak valid` };
    data[field] = date;
  }

  if ("visibilitas" in data && !VISIBILITAS.includes(data.visibilitas))
    return { error: "visibilitas tidak valid" };
  if ("status" in data && !STATUS.includes(data.status))
    return { error: "status tidak valid" };

  if (hasBenefit) {
    const { value: benefitValue, error: benefitError } = parseBenefit(
      body.benefit,
    );
    if (benefitError) return { error: benefitError };
    data.benefit = benefitValue;
  }
  if (hasSyarat) {
    const { value: syaratValue, error: syaratError } = parseSyaratKetentuan(
      body.syaratKetentuan,
    );
    if (syaratError) return { error: syaratError };
    data.syaratKetentuan = syaratValue;
  }

  return { data };
}

//Endpoint
export async function GET(request, context) {
  const user = getAuthUser(request);
  const isAdmin =
    user?.peran === "SUPER_ADMIN" || user?.peran === "ADMIN_EVENT";

  try {
    const { id } = await context.params;
    const event = await prisma.event.findUnique({
      where: { id: Number(id) },
      include: {
        kategoriEvent: { select: { id: true, label: true } },
        subKategoriEvent: { select: { id: true, label: true } },
      },
    });
    if (!event) {
      return NextResponse.json(
        { error: "Event tidak ditemukan" },
        { status: 404 },
      );
    }
    if (
      !isAdmin &&
      (event.status !== "PUBLISH" || event.visibilitas !== "PUBLIK")
    ) {
      return NextResponse.json(
        { error: "Event tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(event);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil event" },
      { status: 500 },
    );
  }
}

export async function PUT(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const eventId = Number((await context.params).id);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return badRequest("ID event tidak valid");
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  const { data, error } = validateBody(body);
  if (error) return badRequest(error);

  try {
    const pengguna = await prisma.pengguna.findUnique({
      where: { id: user.id },
      select: { penyelenggaraId: true },
    });
    if (!pengguna?.penyelenggaraId) {
      return badRequest("Akun admin belum terhubung ke penyelenggara");
    }

    const existing = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        penyelenggaraId: true,
        mulaiPada: true,
        selesaiPada: true,
        kategoriEventId: true,
        subKategoriEventId: true,
      },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Event tidak ditemukan" },
        { status: 404 },
      );
    }
    if (existing.penyelenggaraId !== pengguna.penyelenggaraId) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const mulaiPada = data.mulaiPada ?? existing.mulaiPada;
    const selesaiPada =
      "selesaiPada" in data ? data.selesaiPada : existing.selesaiPada;
    if (selesaiPada && selesaiPada < mulaiPada) {
      return badRequest("selesaiPada harus setelah atau sama dengan mulaiPada");
    }

    const { data: kategoriData, error: kategoriError } =
      await resolveKategoriPatch(body, existing);
    if (kategoriError) return badRequest(kategoriError);

    const updateData = { ...data, ...kategoriData };
    if (updateData.status === "DIHAPUS") {
      return badRequest("Gunakan DELETE untuk menghapus event");
    }
    if (updateData.status && updateData.status !== "DIHAPUS") {
      updateData.dihapusPada = null;
    }

    const event = await prisma.event.update({
      where: { id: eventId },
      data: updateData,
      include: {
        kategoriEvent: { select: { id: true, label: true } },
        subKategoriEvent: { select: { id: true, label: true } },
      },
    });
    return NextResponse.json(event);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui event" },
      { status: 500 },
    );
  }
}

export const PATCH = PUT;

export async function DELETE(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const eventId = Number((await context.params).id);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return badRequest("ID event tidak valid");
  }

  try {
    const pengguna = await prisma.pengguna.findUnique({
      where: { id: user.id },
      select: { penyelenggaraId: true },
    });
    if (!pengguna?.penyelenggaraId) {
      return badRequest("Akun admin belum terhubung ke penyelenggara");
    }

    const existing = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, penyelenggaraId: true, status: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Event tidak ditemukan" },
        { status: 404 },
      );
    }
    if (existing.penyelenggaraId !== pengguna.penyelenggaraId) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
    if (existing.status === "DIHAPUS") {
      return NextResponse.json({ message: "Event sudah dihapus" });
    }

    const event = await prisma.event.update({
      where: { id: eventId },
      data: { status: "DIHAPUS", dihapusPada: new Date() },
      include: {
        kategoriEvent: { select: { id: true, label: true } },
        subKategoriEvent: { select: { id: true, label: true } },
      },
    });

    return NextResponse.json({ message: "Event berhasil dihapus", event });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menghapus event" },
      { status: 500 },
    );
  }
}
