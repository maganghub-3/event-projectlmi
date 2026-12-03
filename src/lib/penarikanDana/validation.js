export const STATUS_PENARIKAN = ["MENUNGGU", "DISETUJUI", "DITOLAK", "DICAIRKAN"];

const TRANSITIONS = {
  MENUNGGU: ["DISETUJUI", "DITOLAK"],
  DISETUJUI: ["DICAIRKAN", "DITOLAK"],
  DITOLAK: [],
  DICAIRKAN: [],
};

export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function validateCreatePenarikan(body) {
  if (!body || typeof body !== "object") {
    return { error: "Body tidak valid" };
  }

  const jumlah = Number(body.jumlah);
  if (!Number.isFinite(jumlah) || jumlah <= 0) {
    return { error: "jumlah harus lebih dari 0" };
  }

  const namaBank = typeof body.namaBank === "string" ? body.namaBank.trim() : "";
  const nomorRekening =
    typeof body.nomorRekening === "string" ? body.nomorRekening.trim() : "";
  const namaPemilikRekening =
    typeof body.namaPemilikRekening === "string"
      ? body.namaPemilikRekening.trim()
      : "";

  if (!namaBank || namaBank.length > 100) {
    return { error: "namaBank wajib diisi dan maksimal 100 karakter" };
  }
  if (!/^[0-9A-Za-z .-]{3,50}$/.test(nomorRekening)) {
    return { error: "nomorRekening tidak valid" };
  }
  if (!namaPemilikRekening || namaPemilikRekening.length > 150) {
    return { error: "namaPemilikRekening wajib diisi dan maksimal 150 karakter" };
  }

  return {
    data: {
      jumlah: Math.round(jumlah * 100) / 100,
      namaBank,
      nomorRekening,
      namaPemilikRekening,
    },
  };
}

export function validateStatusTransition(current, next) {
  if (!STATUS_PENARIKAN.includes(next)) {
    return `status harus salah satu dari ${STATUS_PENARIKAN.join(", ")}`;
  }
  if (current === next) return "Status penarikan sudah sama";
  const allowed = TRANSITIONS[current] ?? [];
  if (!allowed.includes(next)) {
    return `Transisi status dari ${current} ke ${next} tidak diizinkan`;
  }
  return null;
}
