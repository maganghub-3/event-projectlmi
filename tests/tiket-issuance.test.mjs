import test from "node:test";
import assert from "node:assert/strict";
import { issueTicketsForItems } from "../src/lib/tiket/issuance.js";

function fakeClient(created) {
  return {
    tiket: {
      createMany: async ({ data }) => {
        created.push(...data);
        return { count: data.length };
      },
    },
  };
}

test("issueTicketsForItems menerbitkan sisa tiket sesuai jumlah x isi paket", async () => {
  const created = [];
  const items = [
    {
      id: 1,
      jumlah: 2,
      paketBundling: null,
      tiket: [],
      pesanan: { nomorPesanan: "INV-1" },
    },
    {
      id: 2,
      jumlah: 2,
      paketBundling: { jumlah: 4 },
      tiket: [{ id: 91 }, { id: 92 }, { id: 93 }],
      pesanan: { nomorPesanan: "INV-1" },
    },
  ];

  await issueTicketsForItems(fakeClient(created), items);

  assert.equal(created.length, 2 + (8 - 3));
  assert.equal(new Set(created.map((ticket) => ticket.kodeQr)).size, created.length);
  assert.ok(created.every((ticket) => ticket.kodeQr.startsWith("INV-1-")));
  assert.equal(created[0].itemPesananId, 1);
  assert.equal(created[0].namaPemegang, null);
  assert.equal(created[0].noIdentitasPemegang, null);
});

test("issueTicketsForItems tidak membuat tiket bila sudah lengkap", async () => {
  let called = 0;
  const client = {
    tiket: {
      createMany: async () => {
        called += 1;
      },
    },
  };

  await issueTicketsForItems(client, [
    {
      id: 3,
      jumlah: 1,
      paketBundling: null,
      tiket: [{ id: 1 }],
      pesanan: { nomorPesanan: "INV-2" },
    },
  ]);

  assert.equal(called, 0);
});
