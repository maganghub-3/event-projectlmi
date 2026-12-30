import assert from "node:assert/strict";
import test from "node:test";
import {
  mapApiAdminEventUser,
  mapApiEventsToAdminRows,
  slugifyCategoryId,
} from "../src/features/admin/management-api.js";

test("slugifyCategoryId produces valid lowercase hyphenated category IDs", () => {
  assert.equal(slugifyCategoryId("Kajian & Amal"), "kajian-amal");
  assert.equal(slugifyCategoryId("  Workshop / Kelas 2026! "), "workshop-kelas-2026");
  assert.equal(slugifyCategoryId("---"), "");
});

test("mapApiEventsToAdminRows aggregates DIBAYAR orders, quota, and organizer names", () => {
  const organizerById = new Map([[4, "Laksana Kencana"]]);
  const ticketsByEventId = new Map([
    [
      2,
      [
        { id: 1, kuota: 50 },
        { id: 2, kuota: 30 },
      ],
    ],
  ]);
  const orders = [
    {
      eventId: 2,
      status: "DIBAYAR",
      subtotal: 120000,
      potongan: 20000,
      donasi: 10000,
      item: [{ jumlah: 2 }],
    },
    {
      eventId: 2,
      status: "MENUNGGU",
      subtotal: 200000,
      potongan: 0,
      donasi: 5000,
      item: [{ jumlah: 4 }],
    },
  ];

  const rows = mapApiEventsToAdminRows(
    [
      {
        id: 2,
        penyelenggaraId: 4,
        nama: "Culinary Festival 2",
        slug: "culinary-festival-2",
        format: "OFFLINE",
        kota: "Surabaya",
        lokasi: "Kodam V",
        status: "PUBLISH",
        mulaiPada: "2027-01-01T09:00:00.000Z",
        kategoriEvent: { id: "festival", label: "Festival" },
      },
    ],
    { organizerById, ticketsByEventId, orders }
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].organizerName, "Laksana Kencana");
  assert.equal(rows[0].capacity, 80);
  assert.equal(rows[0].sold, 2);
  assert.equal(rows[0].revenue, 100000);
  assert.equal(rows[0].infaqCollected, 10000);
  assert.equal(rows[0].status, "PUBLISH");
});

test("mapApiAdminEventUser normalizes user and linked organizer info", () => {
  const mapped = mapApiAdminEventUser({
    id: 12,
    nama: "Arman",
    email: "arman@eo.id",
    noHp: "08123456789",
    peran: "ADMIN_EVENT",
    status: "AKTIF",
    penyelenggaraId: 4,
    penyelenggara: { id: 4, nama: "Laksana Kencana", kota: "Surabaya", status: "DISETUJUI" },
    dibuatPada: "2026-12-10T04:00:00.000Z",
  });

  assert.equal(mapped.id, 12);
  assert.equal(mapped.organizerName, "Laksana Kencana");
  assert.equal(mapped.city, "Surabaya");
  assert.equal(mapped.status, "AKTIF");
});
