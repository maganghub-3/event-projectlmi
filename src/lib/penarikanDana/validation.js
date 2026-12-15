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

  return {
    data: {
      jumlah: Math.round(jumlah * 100) / 100,
    },
  };
}

export function validateRekeningPenyelenggara(penyelenggara) {
  const namaBank =
    typeof penyelenggara?.namaBank === "string"
      ? penyelenggara.namaBank.trim()
      : "";
  const nomorRekening =
    typeof penyelenggara?.nomorRekening === "string"
      ? penyelenggara.nomorRekening.trim()
      : "";
  const namaPemilikRekening =
    typeof penyelenggara?.namaPemilikRekening === "string"
      ? penyelenggara.namaPemilikRekening.trim()
      : "";

  if (!namaBank || !nomorRekening || !namaPemilikRekening) {
    return "Rekening penyelenggara belum lengkap. Lengkapi data bank di profil penyelenggara";
  }
  if (!/^[0-9A-Za-z .-]{3,50}$/.test(nomorRekening)) {
    return "nomorRekening penyelenggara tidak valid";
  }
  return null;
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
