// Validasi input untuk domain biaya platform.
// Fungsi di sini hanya memeriksa struktur/format body dan menormalkan data,
// tanpa mengakses database.

export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function toNumber(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

function validateNama(value) {
  if (typeof value !== "string" || !value.trim()) {
    return { error: "nama wajib diisi" };
  }
  if (value.trim().length > 100) {
    return { error: "nama maksimal 100 karakter" };
  }
  return { value: value.trim() };
}

function validateNilaiBiaya(value) {
  const nilai = toNumber(value);
  if (!Number.isFinite(nilai) || nilai < 0) {
    return { error: "nilaiBiaya tidak valid" };
  }
  return { value: Math.round(nilai * 100) / 100 };
}

function validateAktif(value) {
  if (typeof value !== "boolean") {
    return { error: "aktif harus berupa boolean" };
  }
  return { value };
}

export function validateCreateBiayaPlatform(body) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const nama = validateNama(body.nama);
  if (nama.error) return { error: nama.error };

  const nilaiBiaya = validateNilaiBiaya(body.nilaiBiaya);
  if (nilaiBiaya.error) return { error: nilaiBiaya.error };

  let aktif = true;
  if (body.aktif !== undefined) {
    const parsed = validateAktif(body.aktif);
    if (parsed.error) return { error: parsed.error };
    aktif = parsed.value;
  }

  return {
    data: {
      nama: nama.value,
      nilaiBiaya: nilaiBiaya.value,
      aktif,
    },
  };
}

export function validateUpdateBiayaPlatform(body) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const data = {};

  if (body.nama !== undefined) {
    const nama = validateNama(body.nama);
    if (nama.error) return { error: nama.error };
    data.nama = nama.value;
  }

  if (body.nilaiBiaya !== undefined) {
    const nilaiBiaya = validateNilaiBiaya(body.nilaiBiaya);
    if (nilaiBiaya.error) return { error: nilaiBiaya.error };
    data.nilaiBiaya = nilaiBiaya.value;
  }

  if (body.aktif !== undefined) {
    const aktif = validateAktif(body.aktif);
    if (aktif.error) return { error: aktif.error };
    data.aktif = aktif.value;
  }

  if (Object.keys(data).length === 0) {
    return { error: "Tidak ada data yang diperbarui" };
  }

  return { data };
}
