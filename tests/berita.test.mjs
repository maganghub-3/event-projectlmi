import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  parsePagination,
  slugifyBerita,
  validateCreateBerita,
  validateUpdateBerita,
} from "../src/lib/berita/validation.js";

test("slug berita dibuat dari judul", () => {
  assert.equal(slugifyBerita("Konser Musik Nusantara!"), "konser-musik-nusantara");
  assert.equal(slugifyBerita("  Festival 2026  "), "festival-2026");
  assert.equal(slugifyBerita("Cerita  Spesial"), "cerita-spesial");
});

test("create berita wajib judul dan isi", () => {
  assert.ok(validateCreateBerita(null).error);
  assert.ok(validateCreateBerita({ isi: "Isi" }).error);
  assert.ok(validateCreateBerita({ judul: "Judul" }).error);
  assert.ok(validateCreateBerita({ judul: " ", isi: "Isi" }).error);
});

test("create berita default tanpa status diterima", () => {
  const { data, error } = validateCreateBerita({
    judul: "Judul Berita",
    isi: "<p>Isi berita</p>",
  });
  assert.equal(error, undefined);
  assert.equal(data.judul, "Judul Berita");
  assert.equal(data.status, undefined);
});

test("status berita hanya DRAFT atau PUBLISH", () => {
  assert.ok(
    validateCreateBerita({ judul: "A", isi: "B", status: "REVIEW" }).error,
  );
  const { data, error } = validateCreateBerita({
    judul: "A",
    isi: "B",
    status: "PUBLISH",
  });
  assert.equal(error, undefined);
  assert.equal(data.status, "PUBLISH");
});

test("slug eksplisit divalidasi", () => {
  assert.ok(
    validateCreateBerita({ judul: "A", isi: "B", slug: "Ada Spasi" }).error,
  );
  assert.equal(
    validateCreateBerita({ judul: "A", isi: "B", slug: null }).error,
    undefined,
  );
  const { data, error } = validateCreateBerita({
    judul: "A",
    isi: "B",
    slug: "slug-valid-2026",
  });
  assert.equal(error, undefined);
  assert.equal(data.slug, "slug-valid-2026");
});

test("slug huruf besar dinormalisasi, slug non-teks ditolak", () => {
  const { data, error } = validateCreateBerita({
    judul: "A",
    isi: "B",
    slug: "Slug-Besar",
  });
  assert.equal(error, undefined);
  assert.equal(data.slug, "slug-besar");

  assert.ok(validateUpdateBerita({ slug: 123 }).error);
  assert.ok(validateUpdateBerita({ slug: "" }).error);
});

test("update berita tanpa field ditolak", () => {
  assert.ok(validateUpdateBerita({}).error);
});

test("update berita sebagian diterima", () => {
  const { data, error } = validateUpdateBerita({ status: "DRAFT" });
  assert.equal(error, undefined);
  assert.deepEqual(data, { status: "DRAFT" });
});

test("pagination default dan batas maksimal", () => {
  const empty = new URLSearchParams();
  assert.deepEqual(parsePagination(empty), {
    page: 1,
    limit: DEFAULT_LIMIT,
    skip: 0,
  });

  const tooBig = new URLSearchParams({ page: "3", limit: "9999" });
  assert.deepEqual(parsePagination(tooBig), {
    page: 3,
    limit: MAX_LIMIT,
    skip: (3 - 1) * MAX_LIMIT,
  });

  const invalid = new URLSearchParams({ page: "0", limit: "-5" });
  assert.deepEqual(parsePagination(invalid), {
    page: 1,
    limit: DEFAULT_LIMIT,
    skip: 0,
  });
});
