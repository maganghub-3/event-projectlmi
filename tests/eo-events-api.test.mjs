import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDailySalesSeries,
  extractNumericRemoteEventId,
  mapApiEventToWorkspaceEvent,
  mapApiPesananToEoOrderRows,
  mapApiTicketsToAttendeeRows,
} from "../src/features/events/eo-api.js";

test("extractNumericRemoteEventId parses numeric and api-prefixed IDs", () => {
  assert.equal(extractNumericRemoteEventId("12"), 12);
  assert.equal(extractNumericRemoteEventId("api-45"), 45);
  assert.equal(extractNumericRemoteEventId("evt_w_abc123"), null);
  assert.equal(extractNumericRemoteEventId(""), null);
});

test("mapApiTicketsToAttendeeRows maps ticket status, bundling unit price, and holder info", () => {
  const rows = mapApiTicketsToAttendeeRows([
    {
      id: 101,
      kodeQr: "TKT-AAA-1",
      namaPemegang: "Aisyah Putri",
      noIdentitasPemegang: "3578010101010001",
      status: "VALID",
      dibuatPada: "2026-12-17T08:00:00.000Z",
      itemPesanan: {
        jumlah: 1,
        subtotal: 120000,
        kategoriTiket: { id: 5, nama: "Reguler" },
        paketBundling: { id: 9, nama: "Berdua Hemat", jumlah: 2 },
        pesanan: {
          id: 77,
          nomorPesanan: "ORD-77",
          status: "DIBAYAR",
          namaPembeli: "Budi",
          emailPembeli: "budi@example.com",
          pembayaran: [{ metode: "QRIS" }],
          event: { id: 1, nama: "Ramadhan Goodness Festival" },
        },
      },
    },
    {
      id: 102,
      kodeQr: "TKT-AAA-2",
      namaPemegang: "Rafi Ahmad",
      status: "TERPAKAI",
      dibuatPada: "2026-12-17T08:05:00.000Z",
      itemPesanan: {
        jumlah: 1,
        subtotal: 50000,
        kategoriTiket: { id: 6, nama: "VIP" },
        pesanan: {
          id: 78,
          nomorPesanan: "ORD-78",
          status: "DIBAYAR",
          emailPembeli: "rafi@example.com",
          pembayaran: [{ metode: "VA" }],
          event: { id: 1, nama: "Ramadhan Goodness Festival" },
        },
      },
    },
  ]);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, "TKT-AAA-1");
  assert.equal(rows[0].eventId, "api-1");
  assert.equal(rows[0].total, 60000);
  assert.equal(rows[0].ticketType, "Berdua Hemat");
  assert.equal(rows[0].payment, "QRIS");
  assert.equal(rows[0].checkedIn, false);
  assert.equal(rows[0].ticketStatus, "aktif");

  assert.equal(rows[1].id, "TKT-AAA-2");
  assert.equal(rows[1].checkedIn, true);
  assert.equal(rows[1].ticketStatus, "sudah masuk");
  assert.equal(rows[1].payment, "Virtual Account");
});

test("mapApiPesananToEoOrderRows aggregates bundling qty and links first valid ticket", () => {
  const pesananList = [
    {
      id: 50,
      nomorPesanan: "LMI-50",
      eventId: 3,
      namaPembeli: "Nadia",
      emailPembeli: "nadia@example.com",
      status: "DIBAYAR",
      total: 152000,
      dibuatPada: "2026-12-17T09:00:00.000Z",
      event: { id: 3, nama: "Kajian Akbar" },
      pembayaran: [{ metode: "EWALLET" }],
      item: [
        {
          jumlah: 2,
          kategoriTiket: { id: 10, nama: "Reguler" },
          paketBundling: { id: 2, nama: "Paket Keluarga", jumlah: 3 },
        },
      ],
    },
  ];
  const tickets = [
    { id: 1, kodeQr: "QR-1", status: "TERPAKAI", itemPesanan: { pesanan: { id: 50 } } },
    { id: 2, kodeQr: "QR-2", status: "VALID", itemPesanan: { pesanan: { id: 50 } } },
  ];

  const rows = mapApiPesananToEoOrderRows(pesananList, tickets);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, "LMI-50");
  assert.equal(rows[0].qty, 6);
  assert.equal(rows[0].orderStatus, "DIBAYAR");
  assert.equal(rows[0].checkedIn, false);
  assert.equal(rows[0].firstTicketCode, "QR-2");
  assert.equal(rows[0].payment, "E-Wallet");
});

test("mapApiEventToWorkspaceEvent computes paid revenue net of promo, sold units, and daily sales", () => {
  const apiEvent = {
    id: 7,
    penyelenggaraId: 2,
    nama: "Festival Kebaikan",
    lokasi: "Kodam 5 Surabaya",
    kota: "Surabaya",
    status: "PUBLISH",
    mulaiPada: "2027-01-01T09:00:00.000Z",
    selesaiPada: "2027-01-02T15:00:00.000Z",
    kategoriEvent: { id: 1, label: "Kajian & Amal" },
  };
  const ticketCategories = [
    { id: 11, nama: "Reguler", harga: 40000, kuota: 100 },
    { id: 12, nama: "VIP", harga: 100000, kuota: 20 },
  ];
  const orders = [
    {
      id: 1,
      eventId: 7,
      status: "DIBAYAR",
      subtotal: 80000,
      potongan: 10000,
      total: 72000,
      dibuatPada: "2026-12-17T08:00:00.000Z",
      item: [{ kategoriTiketId: 11, jumlah: 2 }],
    },
    {
      id: 2,
      eventId: 7,
      status: "MENUNGGU",
      subtotal: 100000,
      potongan: 0,
      total: 102000,
      dibuatPada: "2026-12-17T09:00:00.000Z",
      item: [{ kategoriTiketId: 12, jumlah: 1 }],
    },
  ];

  const workspace = mapApiEventToWorkspaceEvent(apiEvent, {
    ticketCategories,
    orders,
  });

  assert.equal(workspace.id, "api-7");
  assert.equal(workspace.status, "aktif");
  assert.equal(workspace.sold, 2);
  assert.equal(workspace.quota, 120);
  assert.equal(workspace.revenue, 70000);
  assert.equal(workspace.balance, 70000);
  assert.equal(workspace.price, 40000);
  assert.equal(workspace.salesDaily.length, 1);
  assert.equal(workspace.salesDaily[0].sold, 2);
  assert.equal(workspace.salesDaily[0].revenue, 70000);
});

test("buildDailySalesSeries sorts chronologically and excludes unpaid orders", () => {
  const series = buildDailySalesSeries([
    {
      status: "DIBAYAR",
      dibuatPada: "2026-12-18T10:00:00.000Z",
      subtotal: 100000,
      potongan: 0,
      item: [{ jumlah: 2 }],
    },
    {
      status: "DIBAYAR",
      dibuatPada: "2026-12-17T10:00:00.000Z",
      subtotal: 40000,
      potongan: 0,
      item: [{ jumlah: 1 }],
    },
    {
      status: "DIBATALKAN",
      dibuatPada: "2026-12-17T12:00:00.000Z",
      subtotal: 500000,
      potongan: 0,
      item: [{ jumlah: 10 }],
    },
  ]);

  assert.equal(series.length, 2);
  assert.equal(series[0].sold, 1);
  assert.equal(series[0].revenue, 40000);
  assert.equal(series[1].sold, 2);
  assert.equal(series[1].revenue, 100000);
});
