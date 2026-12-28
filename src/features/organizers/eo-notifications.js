import { maskBankNumber } from "../../lib/organizer-profile-config.js";

const SEEN_STORAGE_PREFIX = "lmi_eo_notif_seen_v1_";

function hasBankFields(data = {}) {
  return Boolean(data?.namaBank || data?.nomorRekening || data?.namaPemilikRekening);
}

function describeRequestedScope(dataDiajukan = {}) {
  const hasName = Boolean(dataDiajukan?.nama);
  const hasBank = hasBankFields(dataDiajukan);
  if (hasName && hasBank) return "nama EO & rekening";
  if (hasName) return "nama EO";
  if (hasBank) return "rekening pencairan";
  return "data profil EO";
}

function describeProposedSummary(dataDiajukan = {}) {
  const parts = [];
  if (dataDiajukan?.nama) {
    parts.push(`Nama: ${dataDiajukan.nama}`);
  }
  if (hasBankFields(dataDiajukan)) {
    const bankParts = [
      dataDiajukan.namaBank,
      dataDiajukan.nomorRekening ? maskBankNumber(dataDiajukan.nomorRekening) : null,
    ].filter(Boolean);
    if (bankParts.length) parts.push(bankParts.join(" "));
  }
  return parts.join(" · ");
}

export function formatRelativeTimeId(isoString, now = new Date()) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) return "Baru saja";
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Kemarin";
  if (diffDays < 7) return `${diffDays} hari lalu`;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Ubah daftar PengajuanPerubahanPenyelenggara dari GET /api/penyelenggara/pengajuan
 * menjadi daftar notifikasi EO yang rapi.
 *
 * ID menyertakan status (`pengajuan-{id}-{status}`) sehingga saat admin mengubah
 * status dari MENUNGGU -> DISETUJUI / DITOLAK, notifikasi otomatis muncul sebagai
 * belum dibaca kembali.
 */
export function mapPengajuanToEoNotifications(requests = [], now = new Date()) {
  if (!Array.isArray(requests)) return [];

  return [...requests]
    .filter((item) => item && item.id != null)
    .sort((a, b) => {
      const timeA = new Date(a.diperbaruiPada || a.dibuatPada || 0).getTime();
      const timeB = new Date(b.diperbaruiPada || b.dibuatPada || 0).getTime();
      return timeB - timeA;
    })
    .slice(0, 15)
    .map((item) => {
      const status = String(item.status || "MENUNGGU").toUpperCase();
      const scope = describeRequestedScope(item.dataDiajukan);
      const summary = describeProposedSummary(item.dataDiajukan);
      const adminNote = String(item.catatanAdmin || "").trim();
      const timestamp = item.diperbaruiPada || item.dibuatPada;

      if (status === "DISETUJUI") {
        return {
          id: `pengajuan-${item.id}-DISETUJUI`,
          status,
          tone: "success",
          icon: "checkBadge",
          title: `Pengajuan perubahan ${scope} disetujui`,
          description:
            adminNote ||
            (summary
              ? `${summary} kini aktif di profil organisasi Anda.`
              : "Perubahan sudah disetujui Super Admin dan aktif di profil Anda."),
          time: formatRelativeTimeId(timestamp, now),
          href: "/dashboard-eo/profil?tab=perubahan",
        };
      }

      if (status === "DITOLAK") {
        return {
          id: `pengajuan-${item.id}-DITOLAK`,
          status,
          tone: "danger",
          icon: "alert",
          title: `Pengajuan perubahan ${scope} ditolak`,
          description: adminNote
            ? `Catatan admin: ${adminNote}`
            : "Silakan periksa alasan penolakan dan ajukan ulang di tab Pengajuan Perubahan.",
          time: formatRelativeTimeId(timestamp, now),
          href: "/dashboard-eo/profil?tab=perubahan",
        };
      }

      return {
        id: `pengajuan-${item.id}-MENUNGGU`,
        status: "MENUNGGU",
        tone: "warning",
        icon: "clock",
        title: `Pengajuan perubahan ${scope} menunggu tinjauan`,
        description: summary
          ? `${summary} sedang ditinjau oleh Super Admin.`
          : "Sedang ditinjau oleh Super Admin. Data lama tetap berlaku.",
        time: formatRelativeTimeId(timestamp, now),
        href: "/dashboard-eo/profil?tab=perubahan",
      };
    });
}

export function readSeenEoNotificationIds(ownerId) {
  if (typeof window === "undefined" || !ownerId) return [];
  try {
    const raw = window.localStorage.getItem(`${SEEN_STORAGE_PREFIX}${ownerId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSeenEoNotificationIds(ownerId, ids = []) {
  if (typeof window === "undefined" || !ownerId) return;
  try {
    const unique = Array.from(new Set(ids)).slice(-100);
    window.localStorage.setItem(
      `${SEEN_STORAGE_PREFIX}${ownerId}`,
      JSON.stringify(unique)
    );
  } catch {
    // Abaikan jika storage penuh atau diblokir.
  }
}
