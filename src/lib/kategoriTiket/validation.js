// Validasi input untuk domain kategori tiket.
// Fungsi di sini hanya memeriksa struktur/format body dan menormalkan data,
// tanpa mengakses database.

const DATE_FIELDS = ["jadwalPada", "penjualanMulai", "penjualanSelesai"];

export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function toNumber(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

function toDate(value) {
  if (value === null || value === "") return null;
  if (
    typeof value !== "string" &&
    typeof value !== "number" &&
    !(value instanceof Date)
  ) {
    return undefined;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function validateDates(data, existing) {
  const mulai =
    "penjualanMulai" in data ? data.penjualanMulai : existing?.penjualanMulai;
  const selesai =
    "penjualanSelesai" in data
      ? data.penjualanSelesai
      : existing?.penjualanSelesai;

  if (mulai && selesai && new Date(mulai) > new Date(selesai)) {
    return "penjualanSelesai harus setelah atau sama dengan penjualanMulai";
  }
  return null;
}

export function validateCreateKategoriTiket(body) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const eventId = parseId(body.eventId);
  if (!eventId) {
    return { error: "eventId tidak valid" };
  }

  if (typeof body.nama !== "string" || !body.nama.trim()) {
    return { error: "nama wajib diisi" };
  }

  const harga = toNumber(body.harga);
  if (!Number.isFinite(harga) || harga < 0) {
    return { error: "harga tidak valid" };
  }

  const kuota = toNumber(body.kuota);
  if (!Number.isInteger(kuota) || kuota <= 0) {
    return { error: "kuota harus bilangan bulat positif" };
  }

  const data = {
    eventId,
    nama: body.nama.trim(),
    harga,
    kuota,
  };

  for (const field of DATE_FIELDS) {
    if (body[field] === undefined) {
      data[field] = null;
      continue;
    }
    const date = toDate(body[field]);
    if (date === undefined) {
      return { error: `${field} tidak valid` };
    }
    data[field] = date;
  }

  const dateError = validateDates(data);
  if (dateError) return { error: dateError };

  return { data };
}

export function validateUpdateKategoriTiket(body, existing) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const data = {};

  if (body.eventId !== undefined) {
    const eventId = parseId(body.eventId);
    if (!eventId) {
      return { error: "eventId tidak valid" };
    }
    data.eventId = eventId;
  }

  if (body.nama !== undefined) {
    if (typeof body.nama !== "string" || !body.nama.trim()) {
      return { error: "nama wajib diisi" };
    }
    data.nama = body.nama.trim();
  }

  if (body.harga !== undefined) {
    const harga = toNumber(body.harga);
    if (!Number.isFinite(harga) || harga < 0) {
      return { error: "harga tidak valid" };
    }
    data.harga = harga;
  }

  if (body.kuota !== undefined) {
    const kuota = toNumber(body.kuota);
    if (!Number.isInteger(kuota) || kuota <= 0) {
      return { error: "kuota harus bilangan bulat positif" };
    }
    data.kuota = kuota;
  }

  for (const field of DATE_FIELDS) {
    if (body[field] === undefined) continue;
    const date = toDate(body[field]);
    if (date === undefined) {
      return { error: `${field} tidak valid` };
    }
    data[field] = date;
  }

  if (Object.keys(data).length === 0) {
    return { error: "Tidak ada data yang diperbarui" };
  }

  const dateError = validateDates(data, existing);
  if (dateError) return { error: dateError };

  return { data };
}
