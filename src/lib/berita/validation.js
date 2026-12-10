export const STATUS_BERITA = ["DRAFT", "PUBLISH"];

export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 100;

const JUDUL_MAX = 200;
const SLUG_MAX = 200;
const GAMBAR_MAX = 255;

function badRequest(error) {
  return { error };
}

export function slugifyBerita(value = "") {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-$/g, "");
}

export function validateSlug(value) {
  if (typeof value !== "string") return "slug harus berupa teks";
  const slug = value.trim();
  if (!slug) return "slug tidak boleh kosong";
  if (slug.length > SLUG_MAX) {
    return `slug maksimal ${SLUG_MAX} karakter`;
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "slug hanya boleh huruf kecil, angka, dan tanda hubung";
  }
  return null;
}

function validateJudul(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "judul wajib diisi";
  }
  if (value.trim().length > JUDUL_MAX) {
    return `judul maksimal ${JUDUL_MAX} karakter`;
  }
  return null;
}

function validateIsi(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "isi wajib diisi";
  }
  return null;
}

function validateGambar(value) {
  if (value === null) return null;
  if (typeof value !== "string") {
    return "gambar harus berupa teks atau null";
  }
  if (value.length > GAMBAR_MAX) {
    return `gambar maksimal ${GAMBAR_MAX} karakter`;
  }
  return null;
}

export function validateCreateBerita(body) {
  if (!body || typeof body !== "object") {
    return badRequest("Body tidak valid");
  }

  const judulError = validateJudul(body.judul);
  if (judulError) return badRequest(judulError);

  const isiError = validateIsi(body.isi);
  if (isiError) return badRequest(isiError);

  const data = {
    judul: body.judul.trim(),
    isi: body.isi,
  };

  if (body.gambar !== undefined) {
    const gambarError = validateGambar(body.gambar);
    if (gambarError) return badRequest(gambarError);
    data.gambar = body.gambar === null ? null : body.gambar.trim();
  }

  if (body.slug !== undefined && body.slug !== null && body.slug !== "") {
    if (typeof body.slug !== "string") return badRequest("slug harus berupa teks");
    const slug = body.slug.trim().toLowerCase();
    const slugError = validateSlug(slug);
    if (slugError) return badRequest(slugError);
    data.slug = slug;
  }

  if (body.status !== undefined) {
    if (!STATUS_BERITA.includes(body.status)) {
      return badRequest(
        `status harus salah satu dari ${STATUS_BERITA.join(", ")}`,
      );
    }
    data.status = body.status;
  }

  return { data };
}

export function validateUpdateBerita(body) {
  if (!body || typeof body !== "object") {
    return badRequest("Body tidak valid");
  }

  const data = {};

  if (body.judul !== undefined) {
    const judulError = validateJudul(body.judul);
    if (judulError) return badRequest(judulError);
    data.judul = body.judul.trim();
  }

  if (body.isi !== undefined) {
    const isiError = validateIsi(body.isi);
    if (isiError) return badRequest(isiError);
    data.isi = body.isi;
  }

  if (body.gambar !== undefined) {
    const gambarError = validateGambar(body.gambar);
    if (gambarError) return badRequest(gambarError);
    data.gambar = body.gambar === null ? null : body.gambar.trim();
  }

  if (body.slug !== undefined) {
    if (typeof body.slug !== "string") return badRequest("slug harus berupa teks");
    const slug = body.slug.trim().toLowerCase();
    const slugError = validateSlug(slug);
    if (slugError) return badRequest(slugError);
    data.slug = slug;
  }

  if (body.status !== undefined) {
    if (!STATUS_BERITA.includes(body.status)) {
      return badRequest(
        `status harus salah satu dari ${STATUS_BERITA.join(", ")}`,
      );
    }
    data.status = body.status;
  }

  if (Object.keys(data).length === 0) {
    return badRequest("Tidak ada data yang diperbarui");
  }

  return { data };
}

export function parsePagination(searchParams) {
  const pageRaw = Number(searchParams.get("page") ?? 1);
  const limitRaw = Number(searchParams.get("limit") ?? DEFAULT_LIMIT);

  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const limit =
    Number.isInteger(limitRaw) && limitRaw > 0
      ? Math.min(limitRaw, MAX_LIMIT)
      : DEFAULT_LIMIT;

  return { page, limit, skip: (page - 1) * limit };
}
