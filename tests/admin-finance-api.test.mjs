import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateAdminFinanceByEvent,
  mapApiPenarikanDanaRow,
  mapApiPenarikanDonasiRow,
  mapApiPesananToAdminTransactions,
  mapApiTicketsToAdminRows,
} from "../src/features/admin/finance-api.js";

test("mapApiPesananToAdminTransactions maps bundling qty, net revenue, platform fee, and infaq", () => {
  const organizerByEventId = new Map([[2, "Laksana Kencana"]]);
  const rows = mapApiPesananToAdminTransactions(
    [
      {
        id: 15,
        nomorPesanan: "ORD-15",
        eventId: 2,
        namaPembeli: "Budi Santoso",
        emailPembeli: "budi@example.com",
        subtotal: 200000,
        potongan: 20000,
        biayaAdmin: 3500,
        donasi: 10000,
        total: 193500,
        status: "DIBAYAR",
        dibuatPada: "2026-12-28T03:00:00.000Z",
        event: { id: 2, nama: "Culinary Festival 2" },
        pembayaran: [{ metode: "QRIS" }],
        item: [
          {
            jumlah: 2,
            paketBundling: { id: 1, nama: "Berdua", jumlah: 2 },
          },
        ],
      },
    ],
    { organizerByEventId }
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, "ORD-15");
  assert.equal(rows[0].organizer, "Laksana Kencana");
  assert.equal(rows[0].ticketsCount, 4);
  assert.equal(rows[0].netTicketAmount, 180000);
  assert.equal(rows[0].platformFee, 3500);
  assert.equal(rows[0].infaq, 10000);
  assert.equal(rows[0].total, 193500);
  assert.equal(rows[0].paymentMethod, "QRIS");
  assert.equal(rows[0].paymentMethodLabel, "QRIS");
});

test("aggregateAdminFinanceByEvent sums only DIBAYAR orders per event", () => {
  const organizerById = new Map([[10, "Laksana Kencana"]]);
  const events = [
    { id: 2, nama: "Culinary Festival 2", penyelenggaraId: 10, status: "PUBLISH" },
    { id: 3, nama: "Event Dihapus", penyelenggaraId: 10, status: "DIHAPUS" },
  ];
  const transactions = [
    {
      eventId: 2,
      event: "Culinary Festival 2",
      organizer: "Laksana Kencana",
      ticketsCount: 3,
      netTicketAmount: 120000,
      platformFee: 3000,
      infaq: 5000,
      status: "DIBAYAR",
    },
    {
      eventId: 2,
      event: "Culinary Festival 2",
      organizer: "Laksana Kencana",
      ticketsCount: 2,
      netTicketAmount: 80000,
      platformFee: 3000,
      infaq: 2000,
      status: "MENUNGGU",
    },
  ];

  const agg = aggregateAdminFinanceByEvent(transactions, events, organizerById);
  assert.equal(agg.length, 1);
  assert.equal(agg[0].sold, 3);
  assert.equal(agg[0].revenue, 120000);
  assert.equal(agg[0].platformFee, 3000);
  assert.equal(agg[0].infaqCollected, 5000);
});

test("mapApiTicketsToAdminRows and payout mappers mask bank numbers and map fields", () => {
  const tickets = mapApiTicketsToAdminRows([
    {
      id: 9,
      kodeQr: "TKT-999",
      namaPemegang: "Siti Aminah",
      status: "TERPAKAI",
      dibuatPada: "2026-12-28T03:00:00.000Z",
      itemPesanan: {
        kategoriTiket: { nama: "VIP" },
        pesanan: {
          id: 15,
          nomorPesanan: "ORD-15",
          emailPembeli: "siti@example.com",
          event: { id: 2, nama: "Culinary Festival 2" },
        },
      },
    },
  ]);

  assert.equal(tickets.length, 1);
  assert.equal(tickets[0].code, "TKT-999");
  assert.equal(tickets[0].status, "TERPAKAI");
  assert.equal(tickets[0].ticketType, "VIP");

  const eoPayout = mapApiPenarikanDanaRow({
    id: 4,
    penyelenggaraId: 10,
    jumlah: "250000",
    namaBank: "BSI",
    nomorRekening: "7123456789",
    namaPemilikRekening: "Laksana Kencana",
    status: "MENUNGGU",
    diajukanPada: "2026-12-28T03:00:00.000Z",
  });
  assert.equal(eoPayout.id, "WD-4");
  assert.equal(eoPayout.amount, 250000);
  assert.equal(eoPayout.accountMasked, "•••• 6789");

  const donPayout = mapApiPenarikanDonasiRow({
    id: 7,
    jumlah: "50000",
    status: "DISETUJUI",
    pengguna: { nama: "Admin LMI" },
    diajukanPada: "2026-12-28T03:00:00.000Z",
  });
  assert.equal(donPayout.id, "DON-7");
  assert.equal(donPayout.amount, 50000);
  assert.equal(donPayout.requestedBy, "Admin LMI");
});
