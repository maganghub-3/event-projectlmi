export const STATUS_PESANAN = ["MENUNGGU", "DIBAYAR", "KEDALUWARSA", "DIBATALKAN"];
export const STATUS_PESANAN_AKTIF = ["MENUNGGU", "DIBAYAR"];

const TRANSITIONS = {
  MENUNGGU: ["DIBAYAR", "DIBATALKAN", "KEDALUWARSA"],
  DIBAYAR: ["DIBATALKAN"],
  DIBATALKAN: [],
  KEDALUWARSA: [],
};

export function isStatusAktif(status) {
  return STATUS_PESANAN_AKTIF.includes(status);
}

export function validateStatusTransition(current, next) {
  if (!STATUS_PESANAN.includes(next)) {
    return `status harus salah satu dari ${STATUS_PESANAN.join(", ")}`;
  }
  if (current === next) return "Status pesanan sudah sama";
  const allowed = TRANSITIONS[current] ?? [];
  if (!allowed.includes(next)) {
    return `Transisi status dari ${current} ke ${next} tidak diizinkan`;
  }
  return null;
}
