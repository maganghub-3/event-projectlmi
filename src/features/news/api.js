// Lapisan akses API riil untuk modul Berita & Cerita Event.
// Terhubung langsung ke:
//   - GET    /api/berita
//   - POST   /api/berita
//   - GET    /api/berita/[slug]
//   - PATCH  /api/berita/[slug]
//   - DELETE /api/berita/[slug]

import { authFetch } from "@/lib/authClient";

export const NEWS_STATUS_META = {
  published: {
    label: "Dipublikasikan",
    apiValue: "PUBLISH",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  draft: {
    label: "Draft",
    apiValue: "DRAFT",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export function slugifyNewsTitle(value = "") {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 200)
    .replace(/-$/g, "");
}

export function stripHtmlToPlainText(raw = "") {
  return String(raw || "")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatNewsDate(isoDate) {
  if (!isoDate) return "Baru diterbitkan";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "Baru diterbitkan";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function mapBeritaRecord(record) {
  if (!record) return null;
  const plainText = stripHtmlToPlainText(record.isi || "");
  const words = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const summary =
    plainText.length > 170 ? `${plainText.slice(0, 167).trim()}...` : plainText;
  const isPublished = String(record.status || "").toUpperCase() === "PUBLISH";
  const dateSource =
    (isPublished && record.diterbitkanPada) ||
    record.diperbaruiPada ||
    record.dibuatPada;

  return {
    id: record.id,
    slug: record.slug || "",
    title: record.judul || "Tanpa Judul",
    content: record.isi || "",
    summary,
    photo: record.gambar || "",
    status: isPublished ? "published" : "draft",
    rawStatus: isPublished ? "PUBLISH" : "DRAFT",
    authorName: record.penulis?.nama || "Redaksi LMI Event",
    readTime: `${Math.max(1, Math.ceil(words / 200))} menit baca`,
    publishedAtIso: record.diterbitkanPada || null,
    updatedAtIso: record.diperbaruiPada || record.dibuatPada || null,
    updatedAt: formatNewsDate(dateSource),
  };
}

/**
 * Ambil daftar berita PUBLISH untuk halaman publik (landing & rekomendasi artikel).
 * Sengaja menggunakan credentials: "omit" agar tetap menampilkan seluruh berita
 * terbit dari semua penulis walaupun pengguna sedang login sebagai Admin/EO.
 */
export async function getPublicNews({ page = 1, limit = 12 } = {}) {
  const params = new URLSearchParams({
    page: String(Math.max(1, Number(page) || 1)),
    limit: String(Math.min(100, Math.max(1, Number(limit) || 12))),
  });

  const res = await fetch(`/api/berita?${params.toString()}`, {
    credentials: "omit",
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal memuat daftar berita.");
  }

  const items = (Array.isArray(json.data) ? json.data : [])
    .map(mapBeritaRecord)
    .filter(Boolean);
  return {
    items,
    meta: json.meta || { page: 1, limit, total: items.length, totalPages: 1 },
  };
}

/**
 * Ambil daftar berita milik Admin / EO yang sedang login via GET /api/berita.
 */
export async function getManagedNews({
  status = "",
  page = 1,
  limit = 100,
} = {}) {
  const params = new URLSearchParams({
    page: String(Math.max(1, Number(page) || 1)),
    limit: String(Math.min(100, Math.max(1, Number(limit) || 100))),
  });
  if (status === "PUBLISH" || status === "DRAFT") {
    params.set("status", status);
  }

  const res = await authFetch(`/api/berita?${params.toString()}`, {
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        "Sesi belum aktif atau tidak memiliki akses kelola berita. Silakan masuk kembali."
      );
    }
    throw new Error(json.error || "Gagal memuat daftar berita dari server.");
  }

  const items = (Array.isArray(json.data) ? json.data : [])
    .map(mapBeritaRecord)
    .filter(Boolean);
  return {
    items,
    meta: json.meta || { page: 1, limit, total: items.length, totalPages: 1 },
  };
}

/**
 * Ambil detail 1 berita berdasarkan slug via GET /api/berita/[slug].
 * Menggunakan authFetch agar pemilik berita dapat meninjau draft miliknya sendiri.
 */
export async function getNewsBySlug(slug) {
  if (!slug) return null;
  const res = await authFetch(`/api/berita/${encodeURIComponent(slug)}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal memuat detail berita.");
  }
  return mapBeritaRecord(json.data || json);
}

/**
 * Buat berita baru via POST /api/berita.
 */
export async function createNews({
  judul,
  isi,
  gambar = null,
  slug = "",
  status = "DRAFT",
}) {
  const payload = {
    judul: String(judul || "").trim(),
    isi: String(isi || ""),
    status: status === "PUBLISH" || status === "published" ? "PUBLISH" : "DRAFT",
  };
  const cleanImage = String(gambar || "").trim();
  if (cleanImage && !cleanImage.startsWith("data:") && cleanImage.length <= 255) {
    payload.gambar = cleanImage;
  }
  const cleanSlug = String(slug || "").trim().toLowerCase();
  if (cleanSlug) payload.slug = cleanSlug;

  const res = await authFetch("/api/berita", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal menyimpan berita baru.");
  }
  return mapBeritaRecord(json.data || json);
}

/**
 * Perbarui berita via PATCH /api/berita/[slug].
 */
export async function updateNews(
  currentSlug,
  { judul, isi, gambar, slug, status } = {}
) {
  const payload = {};
  if (judul !== undefined) payload.judul = String(judul).trim();
  if (isi !== undefined) payload.isi = String(isi);
  if (gambar !== undefined) {
    const cleanImage = String(gambar || "").trim();
    if (!cleanImage) {
      payload.gambar = null;
    } else if (!cleanImage.startsWith("data:") && cleanImage.length <= 255) {
      payload.gambar = cleanImage;
    }
  }
  if (slug !== undefined && String(slug).trim()) {
    payload.slug = String(slug).trim().toLowerCase();
  }
  if (status !== undefined) {
    payload.status =
      status === "PUBLISH" || status === "published" ? "PUBLISH" : "DRAFT";
  }

  const res = await authFetch(`/api/berita/${encodeURIComponent(currentSlug)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal memperbarui berita.");
  }
  return mapBeritaRecord(json.data || json);
}

/**
 * Ubah data URI gambar menjadi Blob siap unggah ke endpoint upload berita.
 */
function dataUrlToImageBlob(dataUrl) {
  const raw = String(dataUrl || "").trim();
  const match = raw.match(/^data:(image\/(?:jpeg|jpg|webp|png));base64,(.+)$/i);
  if (!match) return null;

  const mimeRaw = match[1].toLowerCase();
  const mime = mimeRaw === "image/jpg" ? "image/jpeg" : mimeRaw;
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext = mime === "image/webp" ? "webp" : "jpg";
  return { blob: new Blob([bytes], { type: mime }), mime, ext };
}

/**
 * Unggah gambar sampul berita ke POST /api/berita/[slug]/gambar (multipart/form-data, field `gambar`).
 */
export async function uploadNewsCover(slug, coverSource) {
  const cleanSlug = String(slug || "").trim();
  if (!cleanSlug) {
    throw new Error("Slug berita tidak valid untuk unggah gambar.");
  }

  let fileBlob = null;
  let filename = `berita-${cleanSlug}.jpg`;

  if (typeof coverSource === "string" && coverSource.startsWith("data:")) {
    const converted = dataUrlToImageBlob(coverSource);
    if (!converted) {
      throw new Error("Format gambar tidak didukung. Gunakan JPG atau WebP.");
    }
    fileBlob = converted.blob;
    filename = `berita-${cleanSlug}.${converted.ext}`;
  } else if (coverSource && typeof coverSource.arrayBuffer === "function") {
    fileBlob = coverSource;
    const isWebp = String(coverSource.type || "").toLowerCase() === "image/webp";
    filename = coverSource.name || `berita-${cleanSlug}.${isWebp ? "webp" : "jpg"}`;
  } else {
    throw new Error("File gambar sampul tidak valid.");
  }

  const formData = new FormData();
  formData.append("gambar", fileBlob, filename);

  const res = await authFetch(
    `/api/berita/${encodeURIComponent(cleanSlug)}/gambar`,
    {
      method: "POST",
      body: formData,
    }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || "Gagal mengunggah gambar sampul berita.");
    err.status = res.status;
    throw err;
  }

  return json;
}

/**
 * Hapus berita via DELETE /api/berita/[slug].
 */
export async function deleteNews(slug) {
  const res = await authFetch(`/api/berita/${encodeURIComponent(slug)}`, {
    method: "DELETE",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || "Gagal menghapus berita.");
  }
  return json;
}
