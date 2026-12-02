import test from "node:test";
import assert from "node:assert/strict";
import {
  getSellableTickets,
  issueTickets,
  orderCapacity,
  percentSaving,
  revenuePerETicket,
  ticketStatus,
} from "../src/lib/event-tickets.js";

const event = {
  capacity: 1100,
  tickets: [
    { id: "t1", name: "Early Bird", admits: 1, stageGroup: "Umum", price: 100000, quota: 100, sold: 100, saleStart: "2026-12-01", saleEnd: "2026-12-15" },
    { id: "t2", name: "Presale 1", admits: 1, stageGroup: "Umum", price: 125000, quota: 150, sold: 0, saleStart: "2026-12-16", saleEnd: "2026-12-31" },
    { id: "t3", name: "Presale 2", admits: 1, stageGroup: "Umum", price: 150000, quota: 150, sold: 0, saleStart: "2027-01-01", saleEnd: "2027-01-15" },
    { id: "t4", name: "Presale 3", admits: 1, stageGroup: "Umum", price: 175000, quota: 100, sold: 0, saleStart: "2027-01-16", saleEnd: "2027-01-31" },
    { id: "t5", name: "Reguler", admits: 1, stageGroup: "Umum", price: 200000, quota: 300, sold: 0, saleStart: "2027-02-01", saleEnd: "2027-02-14" },
    { id: "t6", name: "Paket 2 Orang", admits: 2, stageGroup: "", price: 380000, quota: 50, sold: 0, saleStart: "2026-12-01", saleEnd: "2027-02-14" },
    { id: "t7", name: "Paket 4 Orang", admits: 4, stageGroup: "", price: 740000, quota: 25, sold: 0, saleStart: "2026-12-01", saleEnd: "2027-02-14" },
    { id: "t8", name: "Paket 8 Orang", admits: 8, stageGroup: "", price: 1440000, quota: 10, sold: 0, saleStart: "2026-12-01", saleEnd: "2027-02-14" },
  ],
};

test("getSellableTickets pada 20 Des hanya Presale 1 dan tiga paket", () => {
  const names = getSellableTickets(event, new Date("2026-12-20T10:00:00Z")).map(
    (ticket) => ticket.name
  );
  assert.deepEqual(names.sort(), [
    "Paket 2 Orang",
    "Paket 4 Orang",
    "Paket 8 Orang",
    "Presale 1",
  ].sort());
});

test("tahap habis tidak dijual walaupun periodenya masih berlaku", () => {
  assert.equal(
    ticketStatus({ ...event.tickets[0], sold: 100, quota: 100 }, new Date("2026-12-10T10:00:00Z")),
    "Habis"
  );
});

test("maksimal satu tahap aktif per seri", () => {
  const overlapEvent = {
    tickets: [
      { id: "a", name: "A", admits: 1, stageGroup: "Umum", saleStart: "2026-12-01", saleEnd: "2026-12-31", sold: 0, quota: 10 },
      { id: "b", name: "B", admits: 1, stageGroup: "Umum", saleStart: "2026-12-15", saleEnd: "2027-01-15", sold: 0, quota: 10 },
    ],
  };
  const names = getSellableTickets(overlapEvent, new Date("2026-12-20T10:00:00Z")).map(
    (ticket) => ticket.name
  );
  assert.deepEqual(names, ["A"]);
});

test("issueTickets menerbitkan q × a e-ticket dengan QR unik", () => {
  const tickets = issueTickets({ id: "item-1", orderId: "ORD-1", quantity: 2, admits: 4 });
  assert.equal(tickets.length, 8);
  assert.equal(new Set(tickets.map((ticket) => ticket.code)).size, 8);
  assert.equal(tickets[0].personIndex, 1);
  assert.equal(tickets[7].packageIndex, 2);
});

test("kapasitas pesanan paket memakai q × a", () => {
  assert.equal(orderCapacity(2, 4), 8);
  assert.equal(orderCapacity(3, 1), 3);
});

test("persentase hemat paket dihitung per orang", () => {
  assert.equal(percentSaving({ price: 740000, admits: 4 }, 200000), 8);
  assert.equal(percentSaving({ price: 380000, admits: 2 }, 200000), 5);
});

test("pendapatan paket dibagi rata per e-ticket", () => {
  assert.equal(revenuePerETicket(740000, 4), 185000);
});
