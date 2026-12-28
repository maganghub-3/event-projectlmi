import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";

const VISIBILITAS = ["PUBLIK", "PRIVAT"];
const STATUS_CREATE = ["DRAFT", "PUBLISH"];
const FORMAT = ["OFFLINE", "ONLINE", "HYBRID"];

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseString(value, field, { required = false, max = 255 } = {}) {
  if (value === undefined) return { value: undefined };
  if (value === null) {
    if (required) return { error: `${field} wajib diisi` };
    return { value: null };
  }
  if (typeof value !== "string") return { error: `${field} harus berupa teks` };
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) return { error: `${field} wajib diisi` };
    return { value: null };
  }
  if (trimmed.length > max) return { error: `${field} maksimal ${max} karakter` };
  return { value: trimmed };
}

function parseDate(value, field, { required = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) return { error: `${field} wajib diisi` };
    return { value: null };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { error: `${field} tidak valid` };
  return { value: date };
}

function parseCapacity(value) {
  if (value === undefined || value === null || value === "") return { value: null };
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) return { error: "capacity harus bilangan bulat positif" };
  return { value: n };
}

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
    return NextResponse.json(events);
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
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return badRequest("Body tidak valid");
    }

    const namaR = parseString(body.nama, "nama", { required: true, max: 200 });
    if (namaR.error) return badRequest(namaR.error);

    const mulaiR = parseDate(body.mulaiPada, "mulaiPada", { required: true });
    if (mulaiR.error) return badRequest(mulaiR.error);
    const selesaiR = parseDate(body.selesaiPada, "selesaiPada");
    if (selesaiR.error) return badRequest(selesaiR.error);
    if (selesaiR.value && selesaiR.value < mulaiR.value) {
      return badRequest("selesaiPada harus setelah atau sama dengan mulaiPada");
    }

    const visibilitas = body.visibilitas ?? "PUBLIK";
    if (!VISIBILITAS.includes(visibilitas)) return badRequest("visibilitas tidak valid");
    const status = body.status ?? "DRAFT";
    if (!STATUS_CREATE.includes(status)) return badRequest("status tidak valid");

    const format = body.format ?? "OFFLINE";
    if (!FORMAT.includes(format)) return badRequest("format tidak valid");

    const slugRaw = body.slug;
    let slug = null;
    if (slugRaw !== undefined && slugRaw !== null && slugRaw !== "") {
      if (typeof slugRaw !== "string") return badRequest("slug harus berupa teks");
      slug = slugify(slugRaw);
      if (!slug) return badRequest("slug tidak valid");
      if (slug.length > 220) return badRequest("slug maksimal 220 karakter");
    }

    if (Object.prototype.hasOwnProperty.call(body, "poster")) {
      return badRequest(
        "poster tidak dapat dikirim lewat endpoint ini; unggah melalui POST /api/events/{id}/poster",
      );
    }
    const lokasiR = parseString(body.lokasi, "lokasi", { max: 200 });
    if (lokasiR.error) return badRequest(lokasiR.error);
    const alamatR = parseString(body.alamat, "alamat", { max: 255 });
    if (alamatR.error) return badRequest(alamatR.error);
    const gmapR = parseString(body.googleMapsLink, "googleMapsLink", { max: 255 });
    if (gmapR.error) return badRequest(gmapR.error);
    const kotaR = parseString(body.kota, "kota", { max: 100 });
    if (kotaR.error) return badRequest(kotaR.error);
    const tzR = parseString(body.timezone, "timezone", { max: 50 });
    if (tzR.error) return badRequest(tzR.error);
    const batasR = parseString(body.batasUsia, "batasUsia", { max: 50 });
    if (batasR.error) return badRequest(batasR.error);

    let deskripsi = null;
    if (body.deskripsi !== undefined && body.deskripsi !== null) {
      if (typeof body.deskripsi !== "string") return badRequest("deskripsi harus berupa teks");
      deskripsi = body.deskripsi;
    }

    const capacityR = parseCapacity(body.capacity);
    if (capacityR.error) return badRequest(capacityR.error);

    const tagsR = parseStringArray(body.tags, "tags", { maxItems: 20, maxLen: 50 });
    if (tagsR.error) return badRequest(tagsR.error);

    const pengguna = await prisma.pengguna.findUnique({
      where: { id: user.id },
    });
    if (!pengguna?.penyelenggaraId) {
      return badRequest("Akun admin belum terhubung ke penyelenggara");
    }

    const { data: kategoriData, error: kategoriError } = await resolveKategori(
      body.kategoriEventId,
      body.subKategoriEventId,
    );
    if (kategoriError) return badRequest(kategoriError);

    const { value: benefitValue, error: benefitError } = parseBenefit(body.benefit);
    if (benefitError) return badRequest(benefitError);
    const { value: syaratValue, error: syaratError } = parseSyaratKetentuan(body.syaratKetentuan);
    if (syaratError) return badRequest(syaratError);

    const event = await prisma.event.create({
      data: {
        penyelenggaraId: pengguna.penyelenggaraId,
        nama: namaR.value,
        slug,
        poster: null,
        format,
        lokasi: lokasiR.value ?? null,
        alamat: alamatR.value ?? null,
        googleMapsLink: gmapR.value ?? null,
        kota: kotaR.value ?? null,
        timezone: tzR.value ?? "Asia/Jakarta",
        capacity: capacityR.value,
        batasUsia: batasR.value ?? null,
        deskripsi,
        ...(syaratValue !== undefined ? { syaratKetentuan: syaratValue } : {}),
        ...(benefitValue !== undefined ? { benefit: benefitValue } : {}),
        ...(tagsR.value !== undefined ? { tags: tagsR.value } : {}),
        mulaiPada: mulaiR.value,
        selesaiPada: selesaiR.value,
        visibilitas,
        status,
        ...kategoriData,
      },
      include: {
        kategoriEvent: { select: { id: true, label: true } },
        subKategoriEvent: { select: { id: true, label: true } },
      },
    });

    return NextResponse.json(event, { status: 201 });
  } catch (err) {
    if (err?.code === "P2002") {
      return NextResponse.json({ error: "Slug event sudah digunakan" }, { status: 409 });
    }
    return NextResponse.json({ error: "Gagal membuat event" }, { status: 500 });
  }
}
