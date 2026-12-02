// Sumber terpusat untuk biaya layanan platform.
// TODO: ambil dari model PengaturanSistem saat backend/API tersedia.

export const FEE_PERCENT = 0.05;
export const FEE_FLAT = 2000;

export function getServiceFee(price) {
  return Math.round(Number(price || 0) * FEE_PERCENT) + FEE_FLAT;
}

export function getBuyerPrice(price, feePayer) {
  const base = Number(price || 0);
  return feePayer === "PEMBELI" ? base + getServiceFee(base) : base;
}

export function getNetRevenue(price, feePayer) {
  const base = Number(price || 0);
  const net = feePayer === "EO" ? base - getServiceFee(base) : base;
  return Math.max(0, net);
}
