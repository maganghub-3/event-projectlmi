import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBackendEventPayload,
  buildEventSlug,
  dataUrlToPosterBlob,
  extractEventIdFromSlug,
  formatEventDateRange,
  isEventEnded,
  mapApiEventToLandingEvent,
  mapCheckoutPaymentMethod,
  sortActiveEventsFirst,
} from "../src/features/events/api.js";

test("buildEventSlug and extractEventIdFromSlug round-trip event IDs cleanly", () => {
  const slug = buildEventSlug({ id: 42, nama: "Kajian Ramadhan Surabaya 2027!" });
  assert.equal(slug, "kajian-ramadhan-surabaya-2027-42");
  assert.equal(extractEventIdFromSlug(slug), 42);
  assert.equal(extractEventIdFromSlug("99"), 99);
  assert.equal(extractEventIdFromSlug("tanpa-id"), null);
});

test("mapApiEventToLandingEvent maps real /api/events payload with organizer and tickets", () => {
  const mapped = mapApiEventToLandingEvent(
    {
      id: 7,
      penyelenggaraId: 12,
      nama: "Workshop Zakat Digital",
      poster: "https://event.lmizakat.id/uploads/poster-7.jpg",
      lokasi: "Gedung Sehati LMI",
      kota: "Surabaya",
      deskripsi: "Paragraf pertama.\n\nParagraf kedua.",
      syaratKetentuan: ["Bawa kartu identitas.", "Hadir 15 menit lebih awal."],
      benefit: ["E-Sertifikat peserta", "Modul digital & makan siang"],
      mulaiPada: "2027-01-20T02:00:00.000Z",
      selesaiPada: "2027-01-20T05:00:00.000Z",
      visibilitas: "PUBLIK",
      status: "PUBLISH",
      kategoriEvent: { id: "workshop", label: "Workshop & Kelas" },
    },
    {
      organizer: {
        id: 12,
        nama: "LMI Academy",
        logo: "/api/penyelenggara/12/logo/file?name=logo.png",
        kota: "Surabaya",
        status: "AKTIF",
      },
      ticketCategories: [
        {
          id: 1,
          nama: "Early Bird",
          harga: 50000,
          kuota: 100,
          terjual: 20,
          penjualanMulai: "2027-01-01T00:00:00.000Z",
        },
        { id: 2, nama: "Reguler", harga: 75000, kuota: 200, terjual: 0 },
      ],
      bundles: [
        {
          id: 5,
          kategoriTiketId: 2,
          nama: "Paket Rombongan 4",
          jumlah: 4,
          harga: 250000,
        },
      ],
    }
  );

  assert.equal(mapped.slug, "workshop-zakat-digital-7");
  assert.equal(mapped.categoryKey, "workshop");
  assert.equal(mapped.price, 50000);
  assert.equal(mapped.organizer.name, "LMI Academy");
  assert.equal(mapped.organizer.logo, "/api/penyelenggara/12/logo/file?name=logo.png");
  assert.equal(mapped.organizer.kota, "Surabaya");
  assert.equal(mapped.organizer.verified, true);
  assert.equal(mapped.ticketTypes.length, 3);
  assert.equal(mapped.ticketTypes[0].quota, 80);
  assert.equal(mapped.ticketTypes[0].saleStart, "2027-01-01T00:00:00.000Z");
  assert.equal(mapped.ticketTypes[2].kategoriTiketId, 2);
  assert.equal(mapped.ticketTypes[2].paketBundlingId, 5);
  assert.equal(mapped.ticketTypes[2].ticketCount, 4);
  assert.equal(mapped.description.length, 2);
  assert.equal(mapped.terms.length, 2);
  assert.deepEqual(mapped.highlights, [
    "E-Sertifikat peserta",
    "Modul digital & makan siang",
  ]);
});

test("buildBackendEventPayload formats PR #13 and PR #14 fields cleanly", () => {
  const payload = buildBackendEventPayload(
    {
      title: "Festival Kuliner Halal",
      slug: "festival-kuliner-halal",
      categoryId: "festival",
      subCategoryId: "Kuliner",
      format: "HYBRID",
      posterData: "data:image/jpeg;base64,/9j/4AAQ",
      posterUrl: "",
      venueName: "Alun-Alun Surabaya",
      address: "Jl. Yos Sudarso No. 15",
      city: "Surabaya",
      timezone: "Asia/Makassar",
      capacity: 500,
      ageLimit: "Semua usia",
      tags: ["#kuliner", "halal", "Surabaya"],
      description: "Acara kuliner halal keluarga.",
      benefits: ["Voucher makan", "Akses panggung utama"],
      terms: "Tiket tidak dapat dikembalikan.\nBawa e-ticket saat masuk.",
      startAt: "2027-02-10T09:00:00+07:00",
      endAt: "2027-02-10T17:00:00+07:00",
      tickets: [],
    },
    {
      status: "PUBLISH",
      categories: [
        {
          id: "festival",
          label: "Festival",
          subKategori: [{ id: 8, label: "Kuliner" }],
        },
      ],
    }
  );

  assert.equal(payload.nama, "Festival Kuliner Halal");
  assert.equal(payload.slug, "festival-kuliner-halal");
  assert.equal(payload.poster, undefined);
  assert.equal(payload.format, "HYBRID");
  assert.equal(payload.lokasi, "Alun-Alun Surabaya");
  assert.equal(payload.alamat, "Jl. Yos Sudarso No. 15");
  assert.equal(payload.timezone, "Asia/Makassar");
  assert.equal(payload.capacity, 500);
  assert.equal(payload.batasUsia, "Semua usia");
  assert.deepEqual(payload.tags, ["kuliner", "halal", "Surabaya"]);
  assert.deepEqual(payload.benefit, ["Voucher makan", "Akses panggung utama"]);
  assert.deepEqual(payload.syaratKetentuan, [
    "Tiket tidak dapat dikembalikan.",
    "Bawa e-ticket saat masuk.",
  ]);
  assert.equal(payload.kategoriEventId, "festival");
  assert.equal(payload.subKategoriEventId, 8);
  assert.equal(payload.status, "PUBLISH");
});

test("dataUrlToPosterBlob converts JPEG and WEBP data URIs into uploadable Blobs", () => {
  const converted = dataUrlToPosterBlob("data:image/jpeg;base64,/9j/4AAQSkZJRg==");
  assert.ok(converted);
  assert.equal(converted.mime, "image/jpeg");
  assert.equal(converted.ext, "jpg");
  assert.ok(converted.blob.size > 0);
  assert.equal(dataUrlToPosterBlob("https://example.com/a.jpg"), null);
});

test("formatEventDateRange handles single-day and multi-day events cleanly", () => {
  assert.equal(
    formatEventDateRange({
      startAt: "2026-11-12T02:00:00.000Z",
      endAt: "2026-11-12T09:00:00.000Z",
    }),
    "12 November 2026"
  );
  assert.equal(
    formatEventDateRange({
      startAt: "2026-11-12T02:00:00.000Z",
      endAt: "2026-11-13T09:00:00.000Z",
    }),
    "12 - 13 November 2026"
  );
  assert.equal(
    formatEventDateRange(
      {
        startAt: "2026-11-12T02:00:00.000Z",
        endAt: "2026-11-13T09:00:00.000Z",
      },
      { short: true }
    ),
    "12 - 13 NOV 2026"
  );
  assert.equal(
    formatEventDateRange({
      startAt: "2026-11-30T02:00:00.000Z",
      endAt: "2026-12-02T09:00:00.000Z",
    }),
    "30 Nov - 02 Des 2026"
  );
});

test("mapCheckoutPaymentMethod maps UI methods to backend enums", () => {
  assert.equal(mapCheckoutPaymentMethod("qris"), "QRIS");
  assert.equal(mapCheckoutPaymentMethod("va-bca"), "VA");
  assert.equal(mapCheckoutPaymentMethod("ewallet"), "EWALLET");
  assert.equal(mapCheckoutPaymentMethod("unknown"), "QRIS");
});

test("buildBackendEventPayload extracts coords from Google Maps embed iframe HTML", () => {
  const embedIframe =
    '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3957.4!2d112.7166!3d-7.2916!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2dd7fb!2sKodam%20V!5e0!3m2!1sid!2sid!4v1700000000000!5m2!1sid!2sid&extra=' +
    "x".repeat(200) +
    '" width="600" height="450"></iframe>';

  const payload = buildBackendEventPayload({
    title: "Tes Embed Peta",
    format: "OFFLINE",
    venueName: "Kodam V",
    address: "Jl. Hayam Wuruk",
    city: "Surabaya",
    mapUrl: embedIframe,
    startAt: "2027-02-10T09:00:00+07:00",
  });

  assert.equal(payload.googleMapsLink, "https://www.google.com/maps?q=-7.2916,112.7166");
  assert.ok(payload.googleMapsLink.length <= 255);
});

test("isEventEnded detects past endAt, past startAt fallback, and ENDED status", () => {
  const now = new Date("2026-06-15T12:00:00.000Z").getTime();

  assert.equal(
    isEventEnded({ endAt: "2026-06-15T11:59:00.000Z" }, now),
    true
  );
  assert.equal(
    isEventEnded({ endAt: "2026-06-15T12:30:00.000Z" }, now),
    false
  );
  assert.equal(
    isEventEnded({ mulaiPada: "2026-06-14T10:00:00.000Z" }, now),
    true
  );
  assert.equal(
    isEventEnded({ mulaiPada: "2026-06-15T06:00:00.000Z" }, now),
    false
  );
  assert.equal(
    isEventEnded({ status: "ENDED", endAt: "2027-01-01T00:00:00.000Z" }, now),
    true
  );
  assert.equal(
    isEventEnded({ endAt: "2020-01-01T00:00:00.000Z" }, 0),
    false
  );
  assert.equal(
    isEventEnded({ status: "ENDED", endAt: "2027-01-01T00:00:00.000Z" }, 0),
    true
  );
  assert.equal(isEventEnded(null, now), false);
});

test("sortActiveEventsFirst keeps active events first while preserving relative order", () => {
  const now = new Date("2026-06-15T12:00:00.000Z").getTime();
  const list = [
    { id: 1, title: "Ended A", endAt: "2026-06-01T00:00:00.000Z" },
    { id: 2, title: "Active A", endAt: "2026-07-01T00:00:00.000Z" },
    { id: 3, title: "Ended B", endAt: "2026-06-10T00:00:00.000Z" },
    { id: 4, title: "Active B", endAt: "2026-08-01T00:00:00.000Z" },
  ];

  const sorted = sortActiveEventsFirst(list, now);
  assert.deepEqual(
    sorted.map((item) => item.id),
    [2, 4, 1, 3]
  );
});
