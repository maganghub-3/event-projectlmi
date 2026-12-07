// Lapisan akses data tipis untuk lencana (badge) sidebar Dashboard Super Admin.
// Seluruh angka saat ini berasal dari data tiruan di @/mocks/admin-sidebar-counts.

import {
  MOCK_ADMIN_SIDEBAR_COUNTS,
  MOCK_SIDEBAR_SLA_TARGETS,
  SIDEBAR_COUNT_POLL_INTERVAL_MS,
} from "@/mocks/admin-sidebar-counts";

// Penyesuaian lokal sementara di memori agar aksi penyelesaian tugas di UI
// (mis. menyetujui/menolak pengajuan EO atau rekening) langsung menurunkan lencana
// saat refreshSidebarCounts() dipanggil tanpa harus menyentuh backend.
const completedDeltaByKey = {
  eoPendaftaran: { count: 0, overdue: 0 },
  eoDokumen: { count: 0, overdue: 0 },
  eoRekening: { count: 0, overdue: 0 },
  event: { count: 0, overdue: 0 },
  transaksi: { count: 0, overdue: 0 },
  keuangan: { count: 0, overdue: 0 },
};

/**
 * TODO (Backend): Hapus helper delta lokal ini setelah getSidebarCounts()
 * mengambil angka riil langsung dari backend.
 */
export function markSidebarTaskCompletedMock(countKey, { wasOverdue = false } = {}) {
  const bucket = completedDeltaByKey[countKey];
  if (!bucket) return;
  bucket.count += 1;
  if (wasOverdue) bucket.overdue += 1;
}

/**
 * TODO (Backend): Ganti fungsi tiruan ini dengan panggilan API backend,
 * misalnya GET /api/admin/sidebar-counts (mengikuti izin peran admin yang sedang login).
 *
 * Kontrak data yang diharapkan dari backend:
 * {
 *   queues: {
 *     // Jumlah tugas menunggu tindakan admin + jumlah item melewati target waktu (SLA):
 *     // - eoPendaftaran : pengajuan EO baru berstatus MENUNGGU_TINJAUAN (target: 2 hari kerja)
 *     // - eoDokumen     : EO aktif yang mengajukan pembaruan/verifikasi dokumen (target: 2 hari kerja)
 *     // - eoRekening    : pengajuan verifikasi rekening atau ganti nama EO (target: 2 hari kerja)
 *     // - event         : event baru berstatus PENDING_REVIEW (target: 1 hari kerja)
 *     // - transaksi     : pengajuan refund pembeli berstatus DIAJUKAN (target: 2 hari kerja)
 *     // - keuangan      : permintaan pencairan dana EO berstatus MENUNGGU (target: 1 hari kerja)
 *     // Menu tanpa kunci (Kelola berita, Data pengguna, Pengaturan & audit, Semua penyelenggara)
 *     // tidak perlu dikembalikan atau tidak ditampilkan sebagai lencana.
 *     eoPendaftaran?: { count: number, overdue: number },
 *     eoDokumen?: { count: number, overdue: number },
 *     eoRekening?: { count: number, overdue: number },
 *     event?: { count: number, overdue: number },
 *     transaksi?: { count: number, overdue: number },
 *     keuangan?: { count: number, overdue: number },
 *   },
 *   // TODO: Konfirmasi ke backend apakah satu EO dapat masuk lebih dari satu antrean
 *   // (eoPendaftaran, eoDokumen, eoRekening) sekaligus. Jika bisa, backend sebaiknya
 *   // juga menyediakan angka unik untuk induk "Penyelenggara (EO)" agar tidak terhitung ganda.
 *   slaTargets: Record<string, string>, // Nilai target waktu tinjauan per antrean
 *   pollIntervalSeconds: number,        // Rekomendasi jeda penyegaran (bawaan: 60 detik)
 *   staleAfterSeconds: number,          // Kapan data dianggap usang (mis. 60 detik)
 *   generatedAt: string                 // ISO timestamp dari server
 * }
 */
export async function getSidebarCounts({ simulateError = false } = {}) {
  await new Promise((resolve) => setTimeout(resolve, 120));

  if (simulateError) {
    throw new Error("Gagal mengambil hitungan lencana sidebar.");
  }

  const queues = {};
  for (const [key, base] of Object.entries(MOCK_ADMIN_SIDEBAR_COUNTS)) {
    const delta = completedDeltaByKey[key] || { count: 0, overdue: 0 };
    const nextCount = Math.max(0, Number(base.count || 0) - delta.count);
    const nextOverdue = Math.min(
      nextCount,
      Math.max(0, Number(base.overdue || 0) - delta.overdue)
    );
    queues[key] = { count: nextCount, overdue: nextOverdue };
  }

  return {
    queues,
    slaTargets: MOCK_SIDEBAR_SLA_TARGETS,
    pollIntervalSeconds: Math.round(SIDEBAR_COUNT_POLL_INTERVAL_MS / 1000),
    staleAfterSeconds: 60,
    generatedAt: new Date().toISOString(),
  };
}
