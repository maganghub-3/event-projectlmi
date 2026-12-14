const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM = "LMI Event <onboarding@resend.dev>";

export async function sendEmail({ to, subject, html, from }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY belum dikonfigurasi");
  }

  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: from || process.env.EMAIL_FROM || DEFAULT_FROM,
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Gagal mengirim email (${response.status})${detail ? `: ${detail}` : ""}`,
    );
  }

  return response.json();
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
// setelah akun berhasil dibuat. Pengiriman memakai Resend lewat sendEmail.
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
