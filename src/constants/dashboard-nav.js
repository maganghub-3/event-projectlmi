// Konfigurasi terpusat menu & sub-menu sidebar untuk seluruh dashboard (Admin, EO, Pembeli).

export function buildAdminNavItems(counts = {}) {
  const {
    pendingEoApplications = 0,
    pendingEoDocs = 0,
    pendingEoBankOrName = 0,
    pendingEos = 0,
    pendingEvents = 0,
    pendingRefunds = 0,
    pendingPayouts = 0,
  } = counts;

  return [
    {
      title: "Menu Utama",
      items: [
        { id: "overview", label: "Ringkasan", href: "/dashboard-admin", icon: "dashboard" },
        {
          id: "eo",
          label: "Penyelenggara (EO)",
          href: "/dashboard-admin/eo",
          icon: "building",
          ...(pendingEos > 0
            ? { badge: String(pendingEos), badgeColor: "bg-amber-100 text-amber-800" }
            : {}),
          children: [
            {
              id: "eo-pendaftaran",
              label: "Pendaftaran EO Baru",
              href: "/dashboard-admin/eo/pendaftaran",
              ...(pendingEoApplications > 0
                ? { badge: String(pendingEoApplications), badgeColor: "bg-amber-100 text-amber-800" }
                : {}),
            },
            {
              id: "eo-verifikasi",
              label: "Verifikasi Dokumen",
              href: "/dashboard-admin/eo/verifikasi",
              ...(pendingEoDocs > 0
                ? { badge: String(pendingEoDocs), badgeColor: "bg-amber-100 text-amber-800" }
                : {}),
            },
            {
              id: "eo-rekening",
              label: "Rekening & Ganti Nama",
              href: "/dashboard-admin/eo/rekening",
              ...(pendingEoBankOrName > 0
                ? { badge: String(pendingEoBankOrName), badgeColor: "bg-amber-100 text-amber-800" }
                : {}),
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
          ...(pendingEvents > 0
            ? { badge: `${pendingEvents} Review`, badgeColor: "bg-amber-100 text-amber-800" }
            : {}),
        },
        {
          id: "transaksi",
          label: "Transaksi & Refund",
          href: "/dashboard-admin/transaksi",
          icon: "creditCard",
          ...(pendingRefunds > 0
            ? { badge: `${pendingRefunds} Refund`, badgeColor: "bg-rose-100 text-rose-700" }
            : {}),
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
          ...(pendingPayouts > 0
            ? { badge: String(pendingPayouts), badgeColor: "bg-emerald-100 text-emerald-800" }
            : {}),
        },
        { id: "berita", label: "Kelola Berita", href: "/dashboard-admin/berita", icon: "news" },
      ],
    },
    {
      title: "Pengguna & Sistem",
      items: [
        { id: "pengguna", label: "Data Pengguna", href: "/dashboard-admin/pengguna", icon: "users" },
        { id: "pengaturan", label: "Pengaturan & Audit", href: "/dashboard-admin/pengaturan", icon: "cog" },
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
