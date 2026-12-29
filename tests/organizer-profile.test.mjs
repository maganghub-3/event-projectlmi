import test from "node:test";
import assert from "node:assert/strict";
import { normalizePhone } from "../src/lib/auth-utils.js";
import {
  normalizeWhatsapp,
  slugifyOrganizer,
  validateBank,
  validateDocumentFile,
  validateLogoUrl,
  validateOrganizerName,
  validateOrganizerSlug,
  validatePublicContact,
  validateSocials,
} from "../src/lib/organizer-profile-validation.js";
import { RESERVED_ORGANIZER_SLUGS } from "../src/lib/organizer-profile-config.js";

test("slug dibuat otomatis huruf kecil, angka, tanda hubung", () => {
  assert.equal(slugifyOrganizer("Kolektif Nada Nusantara!"), "kolektif-nada-nusantara");
  assert.equal(slugifyOrganizer("  Festival 2026  "), "festival-2026");
  assert.equal(slugifyOrganizer("Acara  Khusus"), "acara-khusus");
});

test("nama penyelenggara wajib 3-60 karakter", () => {
  assert.ok(validateOrganizerName(""));
  assert.ok(validateOrganizerName("ab"));
  assert.ok(validateOrganizerName("x".repeat(61)));
  assert.equal(validateOrganizerName("Komunitas Nusantara"), null);
});

test("slug 3-40 karakter, unik, tolak kata dicadangan", () => {
  assert.ok(validateOrganizerSlug("ab"));
  assert.ok(validateOrganizerSlug("a".repeat(41)));
  assert.ok(validateOrganizerSlug("Ada Spasi"));
  assert.ok(validateOrganizerSlug("nama-lain", { taken: ["nama-lain"] }));
  for (const reserved of ["admin", "api", "dashboard-eo", "dashboard-admin", "event", "authentication", "checkout"]) {
    assert.ok(RESERVED_ORGANIZER_SLUGS.includes(reserved), `kata cadangan ${reserved}`);
    assert.ok(validateOrganizerSlug(reserved), `tolak slug dicadangan ${reserved}`);
  }
  assert.equal(validateOrganizerSlug("kolektif-nada", { taken: ["lain"] }), null);
});

test("kontak publik minimal salah satu; WhatsApp dinormalisasi +62", () => {
  assert.ok(Object.keys(validatePublicContact({})).length > 0);
  assert.equal(Object.keys(validatePublicContact({ publicEmail: "halo@x.id" })).length, 0);
  assert.equal(Object.keys(validatePublicContact({ whatsapp: "0812-3456-7890" })).length, 0);
  assert.equal(normalizeWhatsapp("081234567890"), "+6281234567890");
  assert.equal(normalizeWhatsapp("+6281234567890"), "+6281234567890");
  assert.equal(normalizePhone("81234567890"), "+6281234567890");
  assert.ok(Object.keys(validatePublicContact({ publicEmail: "bukan-email" })).length > 0);
  assert.ok(Object.keys(validatePublicContact({ whatsapp: "123" })).length > 0);
});

test("website hanya http/https; skema lain ditolak", () => {
  assert.equal(Object.keys(validateSocials({ website: "https://nama.id" })).length, 0);
  assert.equal(Object.keys(validateSocials({ website: "nama.id" })).length, 0); // ditambah https
  for (const bad of ["javascript:alert(1)", "ftp://nama.id", "data:text/html,x", "file:///etc/passwd"]) {
    assert.ok(validateSocials({ website: bad }).website, `tolak ${bad}`);
  }
});

test("Instagram/TikTok nama akun dengan aturan @", () => {
  assert.equal(Object.keys(validateSocials({ instagram: "@nada.nusantara" })).length, 0);
  assert.ok(validateSocials({ tiktok: "nama ber spasi" }).tiktok);
});

test("rekening: nama bank + nama pemilik wajib, nomor hanya angka", () => {
  assert.ok(validateBank({ name: "", number: "123", holder: "x" }).errors.name);
  assert.ok(validateBank({ name: "BCA", number: "", holder: "x" }).errors.number);
  assert.ok(validateBank({ name: "BCA", number: "1234567890", holder: "" }).errors.holder);
  assert.ok(validateBank({ name: "BCA", number: "12a45", holder: "x" }).errors.number);
  const ok = validateBank({ name: "BCA", number: "1234567890", holder: "Kolektif Nada" });
  assert.equal(Object.keys(ok.errors).length, 0);
  assert.equal(ok.number, "1234567890");
});

test("dokumen hanya PDF/JPG/PNG maks 5 MB", () => {
  assert.equal(validateDocumentFile({ type: "application/pdf", size: 1000 }), null);
  assert.equal(validateDocumentFile({ type: "image/jpeg", size: 1000 }), null);
  assert.equal(validateDocumentFile({ type: "image/png", size: 1000 }), null);
  assert.ok(validateDocumentFile({ type: "image/webp", size: 1000 }));
  assert.ok(validateDocumentFile({ type: "application/pdf", size: 6 * 1024 * 1024 }));
});

test("URL logo publik menerima https/http/path relatif <= 255 karakter dan menolak data URI", () => {
  assert.equal(validateLogoUrl(""), null);
  assert.equal(validateLogoUrl("https://event.lmizakat.id/logo.png"), null);
  assert.equal(validateLogoUrl("/api/penyelenggara/2/logo/file?name=a.png"), null);
  assert.ok(validateLogoUrl("data:image/jpeg;base64,abc"));
  assert.ok(validateLogoUrl("javascript:alert(1)"));
  assert.ok(validateLogoUrl(`https://event.lmizakat.id/${"a".repeat(250)}.png`));
});
