import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBackendEventPayload,
  buildEventSlug,
  extractEventIdFromSlug,
  mapApiEventToLandingEvent,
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
      organizer: { id: 12, nama: "LMI Academy", logo: "" },
      ticketCategories: [
        { id: 1, nama: "Early Bird", harga: 50000, kuota: 100, terjual: 20 },
        { id: 2, nama: "Reguler", harga: 75000, kuota: 200, terjual: 0 },
      ],
    }
  );

  assert.equal(mapped.slug, "workshop-zakat-digital-7");
  assert.equal(mapped.categoryKey, "workshop");
  assert.equal(mapped.price, 50000);
  assert.equal(mapped.organizer.name, "LMI Academy");
  assert.equal(mapped.ticketTypes.length, 2);
  assert.equal(mapped.ticketTypes[0].quota, 80);
  assert.equal(mapped.description.length, 2);
  assert.equal(mapped.terms.length, 2);
  assert.deepEqual(mapped.highlights, [
    "E-Sertifikat peserta",
    "Modul digital & makan siang",
  ]);
});

test("buildBackendEventPayload formats benefit[] and syaratKetentuan[] per PR #13", () => {
  const payload = buildBackendEventPayload(
    {
      title: "Festival Kuliner Halal",
      categoryId: "festival",
      subCategoryId: "Kuliner",
      format: "OFFLINE",
      posterUrl: "data:image/png;base64,abc123",
      venueName: "Alun-Alun Surabaya",
      address: "Jl. Yos Sudarso No. 15",
      city: "Surabaya",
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
  assert.equal(payload.poster, null);
  assert.deepEqual(payload.benefit, ["Voucher makan", "Akses panggung utama"]);
  assert.deepEqual(payload.syaratKetentuan, [
    "Tiket tidak dapat dikembalikan.",
    "Bawa e-ticket saat masuk.",
  ]);
  assert.equal(payload.kategoriEventId, "festival");
  assert.equal(payload.subKategoriEventId, 8);
  assert.equal(payload.status, "PUBLISH");
});
