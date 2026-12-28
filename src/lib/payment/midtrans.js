import crypto from "crypto";

// Implementasi payment gateway Midtrans Snap.
// Dokumentasi: https://docs.midtrans.com/docs/snap-snap-integration-guide
const SNAP_SANDBOX = "https://app.sandbox.midtrans.com/snap/v1/transactions";
const SNAP_PRODUCTION = "https://app.midtrans.com/snap/v1/transactions";
const API_SANDBOX = "https://api.sandbox.midtrans.com/v2";
const API_PRODUCTION = "https://api.midtrans.com/v2";

// Pemetaan metode pembayaran internal ke channel yang didukung Snap.
const ENABLED_PAYMENTS = {
  VA: ["bca_va", "bni_va", "bri_va", "permata_va", "other_va", "echannel"],
  QRIS: ["qris"],
  EWALLET: ["gopay", "shopeepay"],
  KARTU_KREDIT: ["credit_card"],
};

function isProduction() {
  return String(process.env.MIDTRANS_IS_PRODUCTION).toLowerCase() === "true";
}

function getServerKey() {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) {
    throw new Error("MIDTRANS_SERVER_KEY belum diatur");
  }
  return key;
}

function getSnapUrl() {
  if (process.env.MIDTRANS_SNAP_URL) return process.env.MIDTRANS_SNAP_URL;
  return isProduction() ? SNAP_PRODUCTION : SNAP_SANDBOX;
}

function getApiBase() {
  return isProduction() ? API_PRODUCTION : API_SANDBOX;
}

function authHeader() {
  return `Basic ${Buffer.from(`${getServerKey()}:`).toString("base64")}`;
}

function toRupiah(value) {
  return Math.max(0, Math.round(Number(value) || 0));
}

// Menghitung expiry transaksi dari env PAYMENT_EXPIRY_MINUTES (default 30).
function getExpiryMinutes() {
  const menit = Number(process.env.PAYMENT_EXPIRY_MINUTES);
  return Number.isFinite(menit) && menit > 0 ? menit : 30;
}

// Midtrans memakai format "YYYY-MM-DD HH:mm:ss +0700" untuk start_time.
function formatMidtransTime(date) {
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (value) => String(value).padStart(2, "0");
  return `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(
    wib.getUTCDate(),
  )} ${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}:${pad(
    wib.getUTCSeconds(),
  )} +0700`;
}

// Memetakan transaction_status Midtrans ke StatusPesanan internal.
export function mapTransactionStatus(payload) {
  const status = String(payload?.transaction_status || "").toLowerCase();
  const fraud = String(payload?.fraud_status || "").toLowerCase();

  if (status === "capture") {
    return fraud === "accept" ? "DIBAYAR" : "MENUNGGU";
  }
  if (status === "settlement") return "DIBAYAR";
  if (status === "pending") return "MENUNGGU";
  if (status === "deny" || status === "cancel") return "DIBATALKAN";
  if (status === "expire") return "KEDALUWARSA";
  if (status === "refund" || status === "partial_refund") return "DIBATALKAN";
  return "MENUNGGU";
}

// Verifikasi signature_key notifikasi Midtrans:
// SHA512(order_id + status_code + gross_amount + server_key).
export function verifyNotificationSignature(payload) {
  const signature = payload?.signature_key;
  if (!signature) return false;

  const raw = `${payload.order_id ?? ""}${payload.status_code ?? ""}${
    payload.gross_amount ?? ""
  }${getServerKey()}`;
  const expected = crypto.createHash("sha512").update(raw).digest("hex");

  if (signature.length !== expected.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(signature, "utf8"),
    Buffer.from(expected, "utf8"),
  );
}

export class MidtransSnapGateway {
  constructor() {
    this.name = "MIDTRANS";
  }

  // Membuat transaksi Snap dan mengembalikan token + redirect_url.
  async createTransaction({ orderId, amount, method, customer }) {
    const grossAmount = toRupiah(amount);
    const expiryMinutes = getExpiryMinutes();

    const body = {
      transaction_details: {
        order_id: orderId,
        gross_amount: grossAmount,
      },
      item_details: [
        {
          id: String(orderId).slice(0, 50),
          price: grossAmount,
          quantity: 1,
          name: `Pembayaran ${orderId}`.slice(0, 50),
        },
      ],
      expiry: {
        start_time: formatMidtransTime(new Date()),
        unit: "minutes",
        duration: expiryMinutes,
      },
    };

    if (customer?.name || customer?.email || customer?.phone) {
      body.customer_details = {
        first_name: customer?.name || undefined,
        email: customer?.email || undefined,
        phone: customer?.phone || undefined,
      };
    }

    const enabled = ENABLED_PAYMENTS[method];
    // if (enabled) body.enabled_payments = enabled;

    const response = await fetch(getSnapUrl(), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authHeader(),
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data?.token) {
      const messages = Array.isArray(data?.error_messages)
        ? data.error_messages.join(", ")
        : data?.status_message || `Midtrans error ${response.status}`;
      const error = new Error(messages);
      error.status = response.status;
      throw error;
    }

    return {
      provider: this.name,
      reference: orderId,
      status: "MENUNGGU",
      metode: method,
      amount: grossAmount,
      redirectUrl: data.redirect_url ?? null,
      token: data.token,
      expiresAt: new Date(Date.now() + expiryMinutes * 60 * 1000),
      instructions: [
        "Selesaikan pembayaran melalui halaman Midtrans Snap.",
        "Status pembayaran diperbarui otomatis melalui notifikasi Midtrans.",
      ],
    };
  }

  // Mengambil status transaksi langsung dari Midtrans.
  async getTransactionStatus(orderId) {
    const response = await fetch(
      `${getApiBase()}/${encodeURIComponent(orderId)}/status`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: authHeader(),
        },
        cache: "no-store",
      },
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data?.status_message || `Midtrans error ${response.status}`,
      );
    }

    return {
      provider: this.name,
      orderId: data.order_id,
      transactionId: data.transaction_id ?? null,
      transactionStatus: data.transaction_status ?? null,
      fraudStatus: data.fraud_status ?? null,
      status: mapTransactionStatus(data),
      raw: data,
    };
  }

  // Placeholder pemrosesan notifikasi pada level gateway.
  async parseNotification(payload) {
    return {
      status: mapTransactionStatus(payload),
      reference: payload?.order_id ?? null,
      transactionId: payload?.transaction_id ?? null,
      raw: payload,
    };
  }
}
