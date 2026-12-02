/**
 * Slug publik penyelenggara. Dipakai bersama oleh dashboard EO dan halaman
 * /penyelenggara/[slug] supaya tautan selalu cocok.
 *
 * Slug dibuat otomatis dari nama (huruf kecil, angka, tanda hubung, 3–40 karakter)
 * dan bisa diubah; unik. Kata yang dicadangkan sistem dicek di
 * src/lib/organizer-profile-validation.js.
 */
import { slugifyOrganizer } from "./organizer-profile-validation.js";

export function organizerSlug(name = "") {
  return slugifyOrganizer(name);
}
