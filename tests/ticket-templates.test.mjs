import test from "node:test";
import assert from "node:assert/strict";
import { EVENT_CATEGORIES } from "../src/constants/event-categories.js";
import {
  buildAddonFromPreset,
  buildTicketsFromCategoryTemplate,
  getSuggestedAddOnsForCategory,
  getTicketTemplateForCategory,
} from "../src/constants/ticket-templates.js";
import {
  summarizeAddonSales,
  summarizeMerchandiseVariants,
} from "../src/lib/event-tickets.js";

test("seluruh 13 kategori memiliki template tiket dan rekomendasi benefit", () => {
  assert.equal(EVENT_CATEGORIES.length, 13);
  for (const category of EVENT_CATEGORIES) {
    const tpl = getTicketTemplateForCategory(category.id);
    assert.ok(tpl.presetTickets.length >= 2, `Kategori ${category.id} minimal 2 tiket`);
    assert.ok(
      tpl.suggestedBenefits.length >= 5,
      `Kategori ${category.id} minimal 5 benefit rekomendasi`
    );
  }
});

test("buildTicketsFromCategoryTemplate menjaga kapasitas, maxPerOrder, dan seri tidak tumpang tindih", () => {
  for (const category of EVENT_CATEGORIES) {
    const tickets = buildTicketsFromCategoryTemplate(category.id, {
      capacity: 120,
      saleStart: "2026-12-08T00:00",
      saleEnd: "2026-12-30T23:59",
    });

    const totalPeople = tickets.reduce(
      (sum, ticket) => sum + ticket.quota * ticket.admits,
      0
    );
    assert.ok(
      totalPeople <= 120,
      `Kategori ${category.id} melebihi kapasitas: ${totalPeople} > 120`
    );

    const bySeries = new Map();
    for (const ticket of tickets) {
      assert.ok(ticket.quota >= 1);
      assert.ok(ticket.maxPerOrder <= ticket.quota);
      assert.ok(Array.isArray(ticket.benefits) && ticket.benefits.length > 0);
      const key = String(ticket.stageGroup || "").trim().toLowerCase();
      if (!key) continue;
      const list = bySeries.get(key) || [];
      list.push(ticket);
      bySeries.set(key, list);
    }

    for (const [series, list] of bySeries.entries()) {
      for (let a = 0; a < list.length; a += 1) {
        for (let b = a + 1; b < list.length; b += 1) {
          const overlaps =
            list[a].saleStart <= list[b].saleEnd &&
            list[b].saleStart <= list[a].saleEnd;
          assert.equal(
            overlaps,
            false,
            `Kategori ${category.id} seri ${series} tidak boleh tumpang tindih`
          );
        }
      }
    }
  }
});

test("template olahraga menyertakan merchandise jersey bervarian dan field peserta wajib", () => {
  const tickets = buildTicketsFromCategoryTemplate("olahraga", {
    capacity: 150,
    saleStart: "2026-12-08T00:00",
    saleEnd: "2026-12-30T23:59",
  });
  const funRun = tickets.find((t) => t.name === "5K Fun Run");
  assert.ok(funRun);
  assert.equal(funRun.includedItems.length, 1);
  assert.ok(funRun.includedItems[0].variants.includes("M"));
  assert.ok(funRun.attendeeFields.some((f) => f.id === "emergency_contact" && f.required));
});

test("summarizeMerchandiseVariants menghitung rekap ukuran hanya dari pesanan lunas", () => {
  const ticketTypes = [
    {
      id: "t-5k",
      includedItems: [
        {
          id: "inc-jersey-5k",
          name: "Jersey Race Pack 5K",
          variantLabel: "Ukuran Jersey",
          variants: ["S", "M", "L"],
        },
      ],
    },
  ];
  const orders = [
    {
      status: "paid",
      attendees: [
        { merchChoices: { "inc-jersey-5k": "M" } },
        { merchChoices: { "inc-jersey-5k": "L" } },
        { merchChoices: { "inc-jersey-5k": "M" } },
      ],
    },
    {
      status: "pending_payment",
      attendees: [{ merchChoices: { "inc-jersey-5k": "S" } }],
    },
  ];

  const recap = summarizeMerchandiseVariants(ticketTypes, orders);
  assert.equal(recap.length, 1);
  assert.equal(recap[0].totalOrdered, 3);
  assert.deepEqual(recap[0].counts, [
    { variant: "S", count: 0 },
    { variant: "M", count: 2 },
    { variant: "L", count: 1 },
  ]);
});

test("seluruh 13 kategori memiliki saran add-on merchandise yang valid", () => {
  for (const category of EVENT_CATEGORIES) {
    const presets = getSuggestedAddOnsForCategory(category.id);
    assert.ok(presets.length >= 2, `Kategori ${category.id} minimal 2 saran add-on`);
    for (const preset of presets) {
      const built = buildAddonFromPreset(preset, `addon-test-${preset.key}`);
      assert.ok(built.name.length >= 2);
      assert.ok(built.price >= 0);
      assert.ok(built.quota >= 1);
      assert.ok(built.maxPerOrder >= 1 && built.maxPerOrder <= built.quota);
      assert.ok(["VENUE", "DELIVERY"].includes(built.pickupMode));
    }
  }
});

test("summarizeAddonSales menghitung qty terjual, sisa stok, dan pendapatan dari pesanan lunas saja", () => {
  const addons = [
    {
      id: "addon-kaos",
      name: "Kaos Tur Official",
      price: 135000,
      quota: 50,
      pickupMode: "VENUE",
      variantLabel: "Ukuran",
      variants: ["M", "L", "XL"],
    },
  ];
  const orders = [
    {
      status: "paid",
      addons: [
        { addonId: "addon-kaos", name: "Kaos Tur Official", variant: "M", price: 135000, qty: 2 },
        { addonId: "addon-kaos", name: "Kaos Tur Official", variant: "L", price: 135000, qty: 1 },
      ],
    },
    {
      status: "pending_payment",
      addons: [
        { addonId: "addon-kaos", name: "Kaos Tur Official", variant: "XL", price: 135000, qty: 4 },
      ],
    },
  ];

  const recap = summarizeAddonSales(addons, orders);
  assert.equal(recap.length, 1);
  assert.equal(recap[0].soldQty, 3);
  assert.equal(recap[0].remaining, 47);
  assert.equal(recap[0].revenue, 405000);
  assert.deepEqual(recap[0].variants, [
    { variant: "M", count: 2 },
    { variant: "L", count: 1 },
    { variant: "XL", count: 0 },
  ]);
});
