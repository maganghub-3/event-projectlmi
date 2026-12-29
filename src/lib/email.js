import nodemailer from "nodemailer";

function createTransporter() {
  const port = Number(process.env.SMTP_PORT || 465);
  const secure =
    process.env.SMTP_SECURE != null
      ? String(process.env.SMTP_SECURE) !== "false"
      : port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

const transporter = createTransporter();

export async function sendEmail({ to, subject, html, from, attachments }) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    throw new Error("SMTP_USER/SMTP_PASS belum dikonfigurasi");
  }

  return transporter.sendMail({
    from: from || process.env.EMAIL_FROM || user,
    to: Array.isArray(to) ? to.join(", ") : to,
    subject,
    html,
    ...(attachments?.length ? { attachments } : {}),
  });
}

export function buildAccountEmail({ nama, email, password, loginUrl }) {
  const safeNama = escapeHtml(nama);
  const safeEmail = escapeHtml(email);
  const safePassword = escapeHtml(password);
  const safeLoginUrl = escapeHtml(loginUrl);

  return `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a">
      <h2 style="margin:0 0 12px">Akun Penyelenggara LMI Event</h2>
      <p>Halo ${safeNama},</p>
      <p>
        Pengajuan verifikasi penyelenggara Anda telah disetujui. Akun Admin
        Event Anda sudah aktif dengan detail berikut:
      </p>
      <table style="border-collapse:collapse;margin:16px 0">
        <tr>
          <td style="padding:4px 12px 4px 0;color:#64748b">Email</td>
          <td style="padding:4px 0"><strong>${safeEmail}</strong></td>
        </tr>
        <tr>
          <td style="padding:4px 12px 4px 0;color:#64748b">Kata sandi</td>
          <td style="padding:4px 0"><strong>${safePassword}</strong></td>
        </tr>
      </table>
      <p>
        Masuk melalui
        <a href="${safeLoginUrl}">${safeLoginUrl}</a>
        lalu segera ubah kata sandi Anda.
      </p>
      <p style="color:#64748b;font-size:12px">
        Jika Anda tidak merasa mengajukan verifikasi, abaikan email ini.
      </p>
    </div>
  `;
}

// Proses kirim detail akun (email + kata sandi + tautan login) ke pengaju
// setelah akun berhasil dibuat. Pengiriman memakai SMTP (Gmail) lewat nodemailer.
export function sendAccountCreatedEmail({ nama, email, password, loginUrl }) {
  return sendEmail({
    to: email,
    subject: "Akun Penyelenggara LMI Event Anda Telah Aktif",
    html: buildAccountEmail({ nama, email, password, loginUrl }),
  });
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildTicketEmail({ namaPembeli, nomorPesanan, namaEvent, tanggalEvent, lokasi, totalTiket }) {
  const safeNama = escapeHtml(namaPembeli || "Pembeli");
  const safeNomor = escapeHtml(nomorPesanan || "-");
  const safeEvent = escapeHtml(namaEvent || "Event");
  const safeTanggal = escapeHtml(tanggalEvent || "-");
  const safeLokasi = escapeHtml(lokasi || "-");
  const safeTotal = escapeHtml(String(totalTiket ?? "-"));

  return `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a">
      <h2 style="margin:0 0 12px">Detail Tiket LMI Event</h2>
      <p>Halo ${safeNama},</p>
      <p>Pembayaran Anda berhasil. Berikut detail pesanan tiket Anda:</p>
      <table style="border-collapse:collapse;margin:16px 0">
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Nomor Pesanan</td><td style="padding:4px 0"><strong>${safeNomor}</strong></td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Event</td><td style="padding:4px 0"><strong>${safeEvent}</strong></td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Tanggal</td><td style="padding:4px 0"><strong>${safeTanggal}</strong></td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Lokasi</td><td style="padding:4px 0"><strong>${safeLokasi}</strong></td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Jumlah Tiket</td><td style="padding:4px 0"><strong>${safeTotal}</strong></td></tr>
      </table>
      <p>Detail tiket (termasuk kode tiket/QR) terlampir pada file PDF.</p>
      <p style="color:#64748b;font-size:12px">Simpan email ini sebagai bukti pembelian Anda.</p>
    </div>
  `;
}

export function sendTicketEmail({ to, namaPembeli, nomorPesanan, namaEvent, tanggalEvent, lokasi, totalTiket, pdfBuffer }) {
  return sendEmail({
    to,
    subject: `Tiket Anda - ${nomorPesanan || "LMI Event"}`,
    html: buildTicketEmail({ namaPembeli, nomorPesanan, namaEvent, tanggalEvent, lokasi, totalTiket }),
    attachments: [
      {
        filename: `tiket-${nomorPesanan || "pesanan"}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ],
  });
}
