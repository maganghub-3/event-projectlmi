import { DummyPaymentGateway } from "./dummy";
import { MidtransSnapGateway } from "./midtrans";

// Daftar provider payment gateway yang tersedia.
const PROVIDERS = {
  dummy: () => new DummyPaymentGateway(),
  midtrans: () => new MidtransSnapGateway(),
};

// Mengembalikan instance payment gateway sesuai env PAYMENT_GATEWAY.
// Default ke "dummy" jika env tidak diisi.
export function getPaymentGateway() {
  const provider = (process.env.PAYMENT_GATEWAY || "dummy").toLowerCase();
  const factory = PROVIDERS[provider];

  // Tolak provider yang belum terdaftar.
  if (!factory) {
    throw new Error(`Payment gateway "${provider}" belum didukung`);
  }

  return factory();
}
