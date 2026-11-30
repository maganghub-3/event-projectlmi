const JENIS_POTONGAN = ["PERSEN", "NOMINAL"];
const DATE_FIELDS = ["berlakuDari", "berlakuSampai"];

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

function validateKode(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "kode wajib diisi";
  }
  return null;
}

function validateJenisPotongan(value) {
  if (!JENIS_POTONGAN.includes(value)) {
    return "jenisPotongan harus PERSEN atau NOMINAL";
  }
  return null;
}

function validateNilaiPotongan(value, jenisPotongan) {
  if (!Number.isFinite(value) || value <= 0) {
    return "nilaiPotongan harus lebih dari 0";
  }
  if (jenisPotongan === "PERSEN" && value > 100) {
    return "nilaiPotongan persen tidak boleh lebih dari 100";
  }
  return null;
}

function validateKuota(value) {
  if (!Number.isInteger(value) || value <= 0) {
    return "kuota harus bilangan bulat positif";
  }
  return null;
}

function validateAktif(value) {
  if (typeof value !== "boolean") {
    return "aktif harus berupa boolean";
  }
  return null;
}

function validateDates(data, existing) {
  const dari =
    "berlakuDari" in data ? data.berlakuDari : existing?.berlakuDari;
  const sampai =
    "berlakuSampai" in data ? data.berlakuSampai : existing?.berlakuSampai;

  if (dari && sampai && new Date(dari) > new Date(sampai)) {
    return "berlakuSampai harus setelah atau sama dengan berlakuDari";
  }
  return null;
}

export function validateCreateKodePromo(body) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const eventId = parseId(body.eventId);
  if (!eventId) {
    return { error: "eventId tidak valid" };
  }

  const kodeError = validateKode(body.kode);
  if (kodeError) return { error: kodeError };

  const jenisError = validateJenisPotongan(body.jenisPotongan);
  if (jenisError) return { error: jenisError };

  const nilaiPotongan = toNumber(body.nilaiPotongan);
  const nilaiError = validateNilaiPotongan(nilaiPotongan, body.jenisPotongan);
  if (nilaiError) return { error: nilaiError };

  const kuota = toNumber(body.kuota);
  const kuotaError = validateKuota(kuota);
  if (kuotaError) return { error: kuotaError };

  const data = {
    eventId,
    kode: body.kode.trim(),
    jenisPotongan: body.jenisPotongan,
    nilaiPotongan,
    kuota,
    aktif: true,
  };

  if (body.aktif !== undefined) {
    const aktifError = validateAktif(body.aktif);
    if (aktifError) return { error: aktifError };
    data.aktif = body.aktif;
  }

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

export function validateUpdateKodePromo(body, existing) {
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

  if (body.kode !== undefined) {
    const kodeError = validateKode(body.kode);
    if (kodeError) return { error: kodeError };
    data.kode = body.kode.trim();
  }

  if (body.jenisPotongan !== undefined) {
    const jenisError = validateJenisPotongan(body.jenisPotongan);
    if (jenisError) return { error: jenisError };
    data.jenisPotongan = body.jenisPotongan;
  }

  if (body.nilaiPotongan !== undefined) {
    data.nilaiPotongan = toNumber(body.nilaiPotongan);
  }

  if (
    data.jenisPotongan !== undefined ||
    data.nilaiPotongan !== undefined
  ) {
    const jenisPotongan = data.jenisPotongan ?? existing.jenisPotongan;
    const nilaiPotongan = data.nilaiPotongan ?? Number(existing.nilaiPotongan);
    const nilaiError = validateNilaiPotongan(nilaiPotongan, jenisPotongan);
    if (nilaiError) return { error: nilaiError };
  }

  if (body.kuota !== undefined) {
    const kuota = toNumber(body.kuota);
    const kuotaError = validateKuota(kuota);
    if (kuotaError) return { error: kuotaError };
    data.kuota = kuota;
  }

  if (body.aktif !== undefined) {
    const aktifError = validateAktif(body.aktif);
    if (aktifError) return { error: aktifError };
    data.aktif = body.aktif;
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

export function validatePromoAvailability(kodePromo, now = new Date()) {
  if (!kodePromo || !kodePromo.aktif) {
    return "Kode promo tidak valid";
  }
  if (kodePromo.berlakuDari && now < new Date(kodePromo.berlakuDari)) {
    return "Kode promo belum berlaku";
  }
  if (kodePromo.berlakuSampai && now > new Date(kodePromo.berlakuSampai)) {
    return "Kode promo sudah kedaluwarsa";
  }
  if (kodePromo.jumlahDipakai >= kodePromo.kuota) {
    return "Kuota kode promo sudah habis";
  }
  return null;
}
