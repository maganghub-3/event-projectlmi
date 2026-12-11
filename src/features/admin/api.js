// Lapisan akses data untuk lencana (badge) sidebar Dashboard Super Admin.
// Mengambil jumlah antrean pengajuan EO riil dari GET /api/verifikasi-penyelenggara.

import { authFetch } from "@/lib/authClient";
import { EO_REVIEW_TARGET_BUSINESS_DAYS } from "@/constants/eo-applications";
import {
  MOCK_SIDEBAR_SLA_TARGETS,
  SIDEBAR_COUNT_POLL_INTERVAL_MS,
} from "@/mocks/admin-sidebar-counts";

function countBusinessDaysSince(isoDateString, now = new Date()) {
  const start = new Date(isoDateString);
  if (Number.isNaN(start.getTime())) return 0;

  const startDay = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate()
  );
  const endDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (endDay <= startDay) return 0;

  let businessDays = 0;
  const cursor = new Date(startDay);
  while (cursor < endDay) {
    cursor.setDate(cursor.getDate() + 1);
    const dayOfWeek = cursor.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      businessDays += 1;
    }
  }
  return businessDays;
}

export function markSidebarTaskCompletedMock() {
  // Tidak diperlukan lagi karena angka antrean diambil langsung dari API.
}

export async function getSidebarCounts({ simulateError = false } = {}) {
  if (simulateError) {
    throw new Error("Gagal mengambil hitungan lencana sidebar.");
  }

  let eoPendaftaran = { count: 0, overdue: 0 };

  try {
    const res = await authFetch(
      "/api/verifikasi-penyelenggara?status=MENUNGGU&limit=100",
      { cache: "no-store" }
    );
    if (res.ok) {
      const json = await res.json().catch(() => ({}));
      const items = Array.isArray(json.data) ? json.data : [];
      const total = Number(json.meta?.total ?? items.length);
      const now = new Date();
      const overdue = items.filter(
        (item) =>
          countBusinessDaysSince(item.dibuatPada, now) >
          EO_REVIEW_TARGET_BUSINESS_DAYS
      ).length;
      eoPendaftaran = { count: total, overdue };
    }
  } catch {
    // Biarkan 0 jika tidak terhubung / belum terautentikasi.
  }

  return {
    queues: {
      eoPendaftaran,
      eoDokumen: { count: 0, overdue: 0 },
      eoRekening: { count: 0, overdue: 0 },
      event: { count: 0, overdue: 0 },
      transaksi: { count: 0, overdue: 0 },
      keuangan: { count: 0, overdue: 0 },
    },
    slaTargets: MOCK_SIDEBAR_SLA_TARGETS,
    pollIntervalSeconds: Math.round(SIDEBAR_COUNT_POLL_INTERVAL_MS / 1000),
    staleAfterSeconds: 60,
    generatedAt: new Date().toISOString(),
  };
}
