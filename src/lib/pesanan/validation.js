// Modul validasi input pembuatan pesanan.
// Hanya memeriksa struktur/format request dan mengembalikan data yang sudah
// dinormalisasi. Tidak ada akses database di sini.

// Daftar metode pembayaran yang didukung enum MetodePembayaran.
export const METODE_PEMBAYARAN = [
  "VA",
  "QRIS",
  "EWALLET",
  "KARTU_KREDIT",
  "TUNAI",
];

// Donasi bersifat opsional; jika diisi, nominal minimal Rp2.000.
export const MIN_DONASI = 2000;

// Memvalidasi body request checkout.
export function validateCreatePesanan(body) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const eventId = Number(body.eventId);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return { error: "eventId tidak valid" };
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { error: "items wajib diisi minimal 1" };
  }

  // Metode pembayaran opsional; jika tidak diisi gunakan "VA".
  const metodePembayaran = body.metodePembayaran ?? "VA";
  if (!METODE_PEMBAYARAN.includes(metodePembayaran)) {
    return { error: "metodePembayaran tidak valid" };
  }

  // Donasi opsional. Nilai 0 / kosong dianggap tidak berdonasi.
  let donasi = 0;
  if (body.donasi != null && body.donasi !== "") {
    donasi = Number(body.donasi);
    if (!Number.isFinite(donasi) || donasi < 0) {
      return { error: "donasi tidak valid" };
    }
    if (donasi > 0 && donasi < MIN_DONASI) {
      return { error: `donasi minimal ${MIN_DONASI}` };
    }
    donasi = Math.round((donasi + Number.EPSILON) * 100) / 100;
  }

  // Normalisasi tiap item agar tipe datanya konsisten.
  const items = [];
  for (let index = 0; index < body.items.length; index++) {
    // Setiap item harus berupa objek.
    const raw = body.items[index];
    if (!raw || typeof raw !== "object") {
      return { error: `items[${index}] tidak valid` };
    }

    // Ubah id dan jumlah menjadi number; paket bundling menjadi null jika kosong.
    const kategoriTiketId = Number(raw.kategoriTiketId);
    const jumlah = Number(raw.jumlah);
    const paketBundlingId =
      raw.paketBundlingId == null ? null : Number(raw.paketBundlingId);

    // Tolak item jika id kategori tidak valid.
    if (!Number.isInteger(kategoriTiketId) || kategoriTiketId <= 0) {
      return { error: `items[${index}].kategoriTiketId tidak valid` };
    }
    // Jumlah tiket/paket harus bilangan bulat positif.
    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      return {
        error: `items[${index}].jumlah harus bilangan bulat positif`,
      };
    }
    // Jika diisi, paket bundling harus berupa id yang valid.
    if (
      paketBundlingId !== null &&
      (!Number.isInteger(paketBundlingId) || paketBundlingId <= 0)
    ) {
      return { error: `items[${index}].paketBundlingId tidak valid` };
    }

    // Simpan item yang sudah valid ke array hasil normalisasi.
    items.push({ kategoriTiketId, jumlah, paketBundlingId });
  }

  const emailPembeli =
    body.emailPembeli == null
      ? ""
      : String(body.emailPembeli).trim().toLowerCase();
  if (emailPembeli && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPembeli)) {
    return { error: "emailPembeli tidak valid" };
  }
  if (emailPembeli.length > 191) {
    return { error: "emailPembeli terlalu panjang" };
  }

  const namaPembeli =
    body.namaPembeli == null ? "" : String(body.namaPembeli).trim();

  // Kembalikan data siap pakai. Field promo dan data pembeli diteruskan
  // apa adanya karena pengolahan lanjutannya dilakukan di service.
  return {
    data: {
      eventId,
      items,
      metodePembayaran,
      donasi,
      kodePromo: body.kodePromo,
      namaPembeli,
      emailPembeli,
      teleponPembeli: body.teleponPembeli,
    },
  };
}
