// Konfigurasi terpusat menu & sub-menu sidebar untuk seluruh dashboard (Admin, EO, Pembeli).
// Pada menu Super Admin, item yang boleh berlencana memiliki `countKey` dan `badgeLabel`.
// Menu tanpa `countKey` tidak pernah menampilkan lencana.

// TODO: Konfirmasi ke backend bahwa satu EO tidak dapat masuk ke dua antrean aktif
// (eoPendaftaran, eoDokumen, eoRekening) sekaligus, agar penjumlahan lencana pada menu induk
// "Penyelenggara (EO)" tidak menghitung ganda.
export function buildAdminNavItems() {
  return [
    {
      title: "Menu Utama",
      items: [
        {
          id: "overview",
          label: "Ringkasan",
          href: "/dashboard-admin",
          icon: "dashboard",
        },
        {
          id: "eo",
          label: "Penyelenggara (EO)",
          href: "/dashboard-admin/eo",
          icon: "building",
          badgeLabel: "tugas penyelenggara menunggu tinjauan",
          children: [
            {
              id: "eo-pendaftaran",
              label: "Pengajuan EO",
              href: "/dashboard-admin/eo/pendaftaran",
              countKey: "eoPendaftaran",
              badgeLabel: "pengajuan EO menunggu tinjauan",
            },
            {
              id: "eo-verifikasi",
              label: "Verifikasi Dokumen",
              href: "/dashboard-admin/eo/verifikasi",
              countKey: "eoDokumen",
              badgeLabel: "dokumen penyelenggara menunggu verifikasi",
            },
            {
              id: "eo-rekening",
              label: "Rekening & Ganti Nama",
              href: "/dashboard-admin/eo/rekening",
              countKey: "eoRekening",
              badgeLabel: "pengajuan rekening atau ganti nama menunggu verifikasi",
            },
            {
              id: "eo-semua",
              label: "Semua Penyelenggara",
              href: "/dashboard-admin/eo/semua",
            },
          ],
        },
        {
          id: "events",
          label: "Kelola Event",
          href: "/dashboard-admin/events",
          icon: "ticket",
          countKey: "event",
          badgeLabel: "event menunggu moderasi",
        },
        {
          id: "transaksi",
          label: "Transaksi & Refund",
          href: "/dashboard-admin/transaksi",
          icon: "creditCard",
          countKey: "transaksi",
          badgeLabel: "pengajuan refund menunggu keputusan",
        },
      ],
    },
    {
      title: "Keuangan & Konten",
      items: [
        {
          id: "keuangan",
          label: "Keuangan & Pencairan",
          href: "/dashboard-admin/keuangan",
          icon: "wallet",
          countKey: "keuangan",
          badgeLabel: "permintaan pencairan dana menunggu proses",
        },
        {
          id: "infaq",
          label: "Program Infaq",
          href: "/dashboard-admin/infaq",
          icon: "heart",
        },
        {
          id: "berita",
          label: "Kelola Berita",
          href: "/dashboard-admin/berita",
          icon: "news",
        },
      ],
    },
    {
      title: "Pengguna & Sistem",
      items: [
        {
          id: "pengguna",
          label: "Data Pengguna",
          href: "/dashboard-admin/pengguna",
          icon: "users",
        },
        {
          id: "pengaturan",
          label: "Pengaturan & Audit",
          href: "/dashboard-admin/pengaturan",
          icon: "cog",
        },
      ],
    },
  ];
}

export const ADMIN_NAV_ITEMS = buildAdminNavItems();

export const EO_NAV_ITEMS = [
  {
    title: "Menu Utama",
    items: [
      { id: "overview", label: "Dashboard", href: "/dashboard-eo", icon: "dashboard" },
      { id: "events", label: "Acara Saya", href: "/dashboard-eo/events", icon: "ticket" },
      { id: "promo", label: "Kode Promo", href: "/dashboard-eo/promo", icon: "sparkles" },
      { id: "transaksi", label: "Pesanan", href: "/dashboard-eo/transaksi", icon: "creditCard" },
      { id: "payout", label: "Keuangan", href: "/dashboard-eo/pencairan", icon: "wallet" },
      { id: "laporan", label: "Laporan", href: "/dashboard-eo/laporan", icon: "chartBar" },
      { id: "berita", label: "Cerita Event", href: "/dashboard-eo/berita", icon: "news" },
    ],
  },
  {
    title: "Organisasi",
    items: [
      { id: "profil", label: "Profil Organisasi", href: "/dashboard-eo/profil", icon: "building" },
      { id: "bantuan", label: "Bantuan", href: "/dashboard-eo/bantuan", icon: "shield" },
    ],
  },
];

// Menu Tingkat 2: muncul di sidebar saat EO membuka salah satu acara.
export function buildEoEventNavItems(eventId) {
  const base = `/dashboard-eo/event/${eventId}`;
  return [
    {
      title: "Navigasi",
      items: [
        { id: "events", label: "Acara Saya", href: "/dashboard-eo/events", icon: "arrowLeft" },
        { id: "berita", label: "Cerita Event", href: "/dashboard-eo/berita", icon: "news" },
      ],
    },
    {
      title: "Menu Acara",
      items: [
        { id: "ringkasan", label: "Ringkasan", href: base, icon: "dashboard" },
        { id: "info", label: "Info Acara", href: `${base}/info`, icon: "news" },
        { id: "tiket", label: "Tiket", href: `${base}/tiket`, icon: "ticket" },
        { id: "pesanan", label: "Pesanan", href: `${base}/pesanan`, icon: "creditCard" },
        { id: "peserta", label: "Peserta & Check-in", href: `${base}/peserta`, icon: "users" },
        { id: "laporan", label: "Laporan", href: `${base}/laporan`, icon: "chartBar" },
        { id: "pengaturan", label: "Pengaturan", href: `${base}/pengaturan`, icon: "cog" },
      ],
    },
  ];
}

export function buildBuyerNavItems(pendingCount = 0) {
  return [
    {
      title: "Menu Utama",
      items: [
        { id: "overview", label: "Beranda Akun", href: "/dashboard-user", icon: "dashboard" },
        { id: "tiket", label: "Tiket Saya", href: "/dashboard-user/tiket", icon: "ticket" },
        {
          id: "pesanan",
          label: "Pesanan",
          href: "/dashboard-user/pesanan",
          icon: "creditCard",
          ...(pendingCount > 0
            ? {
                badge: String(pendingCount),
                badgeColor: "bg-amber-100 text-amber-800",
              }
            : {}),
        },
      ],
    },
    {
      title: "Akun & Layanan",
      items: [
        { id: "profil", label: "Profil & Keamanan", href: "/dashboard-user/profil", icon: "users" },
        { id: "bantuan", label: "Refund & Bantuan", href: "/dashboard-user/bantuan", icon: "shield" },
      ],
    },
  ];
}

export const BUYER_NAV_ITEMS = buildBuyerNavItems(0);

// Deteksi otomatis ID menu/sub-menu aktif berdasarkan pathname (longest-prefix match).
export function resolveActiveNavId(navItems = [], pathname = "") {
  if (!pathname) return null;
  const cleanPath = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  let bestId = null;
  let bestLen = -1;

  for (const section of navItems) {
    for (const item of section.items || []) {
      const candidates = [item, ...(item.children || [])];
      for (const candidate of candidates) {
        if (!candidate?.href) continue;
        const itemPath = candidate.href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
        const isMatch =
          cleanPath === itemPath || cleanPath.startsWith(`${itemPath}/`);
        if (isMatch && itemPath.length > bestLen) {
          bestId = candidate.id;
          bestLen = itemPath.length;
        }
      }
    }
  }

  return bestId;
}
