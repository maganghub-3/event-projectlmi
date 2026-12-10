import { prisma } from "@/lib/prisma";

export const AUTHOR_SELECT = { id: true, nama: true };

/**
 * Cek apakah slug sudah dipakai berita lain.
 * `excludeId` dipakai saat update supaya berita itu sendiri tidak dianggap bentrok.
 */
export async function isSlugTaken(slug, excludeId = null) {
  const existing = await prisma.berita.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!existing) return false;
  return existing.id !== excludeId;
}

/**
 * Membuat slug unik dari judul. Jika sudah dipakai, tambahkan akhiran -2, -3, dst.
 * Jika slug eksplisit dikirim pengguna dan bentrok, pemanggil yang menentukan
 * apakah perlu 409 (lihat route POST/PATCH).
 */
export async function generateUniqueSlug(base, excludeId = null) {
  let candidate = base;
  let counter = 1;
  while (await isSlugTaken(candidate, excludeId)) {
    counter += 1;
    const suffix = `-${counter}`;
    candidate = `${base.slice(0, 200 - suffix.length).replace(/-$/, "")}${suffix}`;
  }
  return candidate;
}
