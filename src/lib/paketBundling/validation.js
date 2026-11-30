export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function toNumber(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

function validateJumlah(value) {
  if (!Number.isInteger(value) || value <= 0) {
    return "jumlah harus bilangan bulat positif";
  }
  return null;
}

function validateHarga(value) {
  if (!Number.isFinite(value) || value < 0) {
    return "harga tidak valid";
  }
  return null;
}

export function validateCreatePaketBundling(body) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const kategoriTiketId = parseId(body.kategoriTiketId);
  if (!kategoriTiketId) {
    return { error: "kategoriTiketId tidak valid" };
  }

  if (typeof body.nama !== "string" || !body.nama.trim()) {
    return { error: "nama wajib diisi" };
  }

  const jumlah = toNumber(body.jumlah);
  const jumlahError = validateJumlah(jumlah);
  if (jumlahError) return { error: jumlahError };

  const harga = toNumber(body.harga);
  const hargaError = validateHarga(harga);
  if (hargaError) return { error: hargaError };

  return {
    data: {
      kategoriTiketId,
      nama: body.nama.trim(),
      jumlah,
      harga,
    },
  };
}

export function validateUpdatePaketBundling(body) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const data = {};

  if (body.kategoriTiketId !== undefined) {
    const kategoriTiketId = parseId(body.kategoriTiketId);
    if (!kategoriTiketId) {
      return { error: "kategoriTiketId tidak valid" };
    }
    data.kategoriTiketId = kategoriTiketId;
  }

  if (body.nama !== undefined) {
    if (typeof body.nama !== "string" || !body.nama.trim()) {
      return { error: "nama wajib diisi" };
    }
    data.nama = body.nama.trim();
  }

  if (body.jumlah !== undefined) {
    const jumlah = toNumber(body.jumlah);
    const jumlahError = validateJumlah(jumlah);
    if (jumlahError) return { error: jumlahError };
    data.jumlah = jumlah;
  }

  if (body.harga !== undefined) {
    const harga = toNumber(body.harga);
    const hargaError = validateHarga(harga);
    if (hargaError) return { error: hargaError };
    data.harga = harga;
  }

  if (Object.keys(data).length === 0) {
    return { error: "Tidak ada data yang diperbarui" };
  }

  return { data };
}
