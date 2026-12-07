import test from "node:test";
import assert from "node:assert/strict";
import {
  MIN_DONASI,
  validateCreatePesanan,
} from "../src/lib/pesanan/validation.js";
import { hitungTotal } from "../src/lib/pesanan/pricing.js";

function checkoutBody(overrides = {}) {
  return {
    eventId: 1,
    items: [{ kategoriTiketId: 1, jumlah: 1 }],
    ...overrides,
  };
}

test("donasi opsional: tanpa donasi dianggap 0", () => {
  const { data, error } = validateCreatePesanan(checkoutBody());
  assert.equal(error, undefined);
  assert.equal(data.donasi, 0);
});

test("donasi minimal 2000", () => {
  const { error } = validateCreatePesanan(checkoutBody({ donasi: 1999 }));
  assert.equal(error, `donasi minimal ${MIN_DONASI}`);
});

test("donasi valid 2000 diterima", () => {
  const { data, error } = validateCreatePesanan(checkoutBody({ donasi: 2000 }));
  assert.equal(error, undefined);
  assert.equal(data.donasi, 2000);
});

test("donasi negatif ditolak", () => {
  const { error } = validateCreatePesanan(checkoutBody({ donasi: -1 }));
  assert.equal(error, "donasi tidak valid");
});

test("total pembayaran menjumlahkan donasi terpisah", () => {
  assert.equal(hitungTotal(10000, 0, 2000), 12000);
  assert.equal(hitungTotal(10000, 1000, 2000), 13000);
  assert.equal(hitungTotal(10000, 0), 10000);
});
