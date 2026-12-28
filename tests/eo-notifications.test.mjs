import test from "node:test";
import assert from "node:assert/strict";
import {
  formatRelativeTimeId,
  mapPengajuanToEoNotifications,
} from "../src/features/organizers/eo-notifications.js";

test("mapPengajuanToEoNotifications maps DISETUJUI, DITOLAK, and MENUNGGU cleanly", () => {
  const now = new Date("2026-12-17T10:00:00.000Z");
  const items = mapPengajuanToEoNotifications(
    [
      {
        id: 1,
        status: "MENUNGGU",
        dataDiajukan: { nama: "LMI Creative Hub" },
        dibuatPada: "2026-12-17T09:50:00.000Z",
        diperbaruiPada: "2026-12-17T09:50:00.000Z",
      },
      {
        id: 2,
        status: "DISETUJUI",
        dataDiajukan: {
          namaBank: "BSI",
          nomorRekening: "7082604191",
          namaPemilikRekening: "Lembaga Manajemen Infaq",
        },
        dibuatPada: "2026-12-17T08:00:00.000Z",
        diperbaruiPada: "2026-12-17T09:55:00.000Z",
      },
      {
        id: 3,
        status: "DITOLAK",
        dataDiajukan: { nama: "Nama Tidak Valid" },
        catatanAdmin: "Nama tidak sesuai dokumen legal.",
        dibuatPada: "2026-12-16T08:00:00.000Z",
        diperbaruiPada: "2026-12-16T09:00:00.000Z",
      },
    ],
    now
  );

  assert.equal(items.length, 3);
  // Urut terbaru berdasarkan diperbaruiPada
  assert.equal(items[0].id, "pengajuan-2-DISETUJUI");
  assert.equal(items[0].tone, "success");
  assert.match(items[0].title, /rekening pencairan disetujui/i);
  // Nomor rekening wajib tersamar (tidak pernah tampil utuh)
  assert.doesNotMatch(items[0].description, /7082604191/);
  assert.match(items[0].description, /4191/);

  assert.equal(items[1].id, "pengajuan-1-MENUNGGU");
  assert.equal(items[1].tone, "warning");
  assert.equal(items[1].time, "10 menit lalu");

  assert.equal(items[2].id, "pengajuan-3-DITOLAK");
  assert.equal(items[2].tone, "danger");
  assert.match(items[2].description, /Nama tidak sesuai dokumen legal/);
});

test("formatRelativeTimeId formats recent and older timestamps cleanly", () => {
  const now = new Date("2026-12-17T10:00:00.000Z");
  assert.equal(formatRelativeTimeId("2026-12-17T09:59:40.000Z", now), "Baru saja");
  assert.equal(formatRelativeTimeId("2026-12-17T09:45:00.000Z", now), "15 menit lalu");
  assert.equal(formatRelativeTimeId("2026-12-17T07:00:00.000Z", now), "3 jam lalu");
  assert.equal(formatRelativeTimeId("2026-12-16T07:00:00.000Z", now), "Kemarin");
});
