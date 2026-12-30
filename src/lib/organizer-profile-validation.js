// Validasi murni untuk profil penyelenggara. Bebas dari React/DOM supaya
// bisa dipakai bersama oleh UI dan tes.

import { isEmail, normalizePhone } from "./auth-utils.js";
import {
  DOCUMENT_TYPES,
  IMAGE_TYPES,
  ORGANIZER_LIMITS,
  RESERVED_ORGANIZER_SLUGS,
} from "./organizer-profile-config.js";

export function slugifyOrganizer(value = "") {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, ORGANIZER_LIMITS.slugMax)
    .replace(/-$/g, "");
}

export function validateOrganizerName(value = "") {
  const name = String(value).trim();
  if (!name) return "Nama penyelenggara wajib diisi.";
  if (name.length < ORGANIZER_LIMITS.nameMin) {
    return `Nama penyelenggara minimal ${ORGANIZER_LIMITS.nameMin} karakter.`;
  }
  if (name.length > ORGANIZER_LIMITS.nameMax) {
    return `Nama penyelenggara maksimal ${ORGANIZER_LIMITS.nameMax} karakter.`;
  }
  return null;
}

export function validateOrganizerSlug(value = "", { taken = [] } = {}) {
  const slug = String(value || "").trim().toLowerCase();
  if (slug.length < ORGANIZER_LIMITS.slugMin || slug.length > ORGANIZER_LIMITS.slugMax) {
    return `Alamat halaman harus ${ORGANIZER_LIMITS.slugMin}–${ORGANIZER_LIMITS.slugMax} karakter.`;
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "Alamat halaman hanya boleh huruf kecil, angka, dan tanda hubung.";
  }
  if (RESERVED_ORGANIZER_SLUGS.includes(slug)) {
    return "Alamat halaman ini dicadangkan sistem. Pilih yang lain.";
  }
  if (taken.some((item) => String(item).toLowerCase() === slug)) {
    return "Alamat halaman ini sudah dipakai penyelenggara lain.";
  }
  return null;
}

export function validateDescription(value = "") {
  if (String(value || "").length > ORGANIZER_LIMITS.descriptionMax) {
    return `Deskripsi maksimal ${ORGANIZER_LIMITS.descriptionMax} karakter.`;
  }
  return null;
}

export function validateLogoUrl(value = "") {
  const raw = String(value || "").trim();
  if (!raw) return null;
  if (raw.startsWith("data:") || raw.startsWith("blob:")) {
    return "Masukkan URL gambar publik (https://... atau /...), bukan data base64.";
  }
  if (raw.length > 255) {
    return "URL logo maksimal 255 karakter (batas kolom database).";
  }
  if (raw.startsWith("/") && !raw.startsWith("//")) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "URL logo harus diawali https://, http://, atau /.";
    }
    if (!parsed.hostname.includes(".")) {
      return "URL logo tidak valid.";
    }
    return null;
  } catch {
    return "URL logo tidak valid. Contoh: https://domain.id/logo.png";
  }
}

export function normalizeWhatsapp(value = "") {
  return normalizePhone(value) || "";
}

// Email publik dan WhatsApp terpisah dari email akun. Minimal salah satu wajib.
export function validatePublicContact({ publicEmail = "", whatsapp = "" } = {}) {
  const errors = {};
  const email = String(publicEmail).trim();
  const phone = normalizeWhatsapp(whatsapp);
  if (!email && !phone) {
    errors.publicEmail = "Isi email publik atau nomor WhatsApp (minimal salah satu).";
    errors.whatsapp = "Isi email publik atau nomor WhatsApp (minimal salah satu).";
    return errors;
  }
  if (email && !isEmail(email)) {
    errors.publicEmail = "Alamat email publik tidak valid.";
  }
  if (whatsapp && !phone) {
    errors.whatsapp = "Nomor WhatsApp tidak valid. Contoh: 081234567890.";
  }
  return errors;
}

export function normalizeWebsite(value = "") {
  let text = String(value || "").trim();
  if (!text) return "";
  // Jika ada skema eksplisit, hanya http/https yang diterima; skema lain ditolak.
  const schemeMatch = text.match(/^([a-z][a-z0-9+.-]*):/i);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== "http" && scheme !== "https") return null;
  } else {
    text = `https://${text}`;
  }
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol)) return null;
  if (!url.hostname.includes(".")) return null;
  return url.toString();
}

export function validateSocials(socials = {}) {
  const errors = {};
  for (const key of ["instagram", "tiktok"]) {
    const handle = String(socials[key] || "").replace(/^@+/, "").trim();
    if (handle && !/^[A-Za-z0-9._]{1,30}$/.test(handle)) {
      errors[key] = "Nama akun hanya boleh huruf, angka, titik, dan garis bawah.";
    }
  }
  const website = String(socials.website || "").trim();
  if (website) {
    const normalized = normalizeWebsite(website);
    if (!normalized) errors.website = "Website harus URL http atau https yang valid.";
  }
  return errors;
}

export function normalizeSocials(socials = {}) {
  const next = { ...socials };
  for (const key of ["instagram", "tiktok"]) {
    const handle = String(socials[key] || "").replace(/^@+/, "").trim();
    next[key] = handle ? `@${handle}` : "";
  }
  next.website = normalizeWebsite(socials.website) || "";
  return next;
}

export function validateBank(bank = {}) {
  const errors = {};
  const name = String(bank.name || "").trim();
  const number = String(bank.number ?? "").trim();
  const holder = String(bank.holder || "").trim();
  if (!name) errors.name = "Pilih nama bank dari daftar.";
  if (!holder) errors.holder = "Nama pemilik rekening wajib diisi.";
  if (!number) {
    errors.number = "Nomor rekening wajib diisi.";
  } else if (!/^\d+$/.test(number)) {
    errors.number = "Nomor rekening hanya boleh angka.";
  }
  return { errors, name, number, holder };
}

export function validateImageFile(file, { types = IMAGE_TYPES, maxBytes = ORGANIZER_LIMITS.logoMaxBytes } = {}) {
  if (!file) return "Pilih berkas terlebih dahulu.";
  if (!types.includes(file.type)) {
    return types === DOCUMENT_TYPES
      ? "Format harus PDF, JPG, atau PNG."
      : "Format harus JPG, PNG, atau WebP.";
  }
  if (Number(file.size || 0) > maxBytes) {
    const limit = maxBytes === ORGANIZER_LIMITS.documentMaxBytes ? "5 MB" : maxBytes === ORGANIZER_LIMITS.bannerMaxBytes ? "3 MB" : "2 MB";
    return `Ukuran berkas maksimal ${limit}.`;
  }
  return null;
}

export function validateDocumentFile(file) {
  return validateImageFile(file, {
    types: DOCUMENT_TYPES,
    maxBytes: ORGANIZER_LIMITS.documentMaxBytes,
  });
}

export function isWideImage(width = 0, height = 0) {
  return width > 0 && height > 0 && width > height;
}

export function isSquareImage(width = 0, height = 0) {
  return width === height && width > 0;
}
