export const CATEGORIES = [
  { id: "all", name: "Semua Kategori", count: "1 event" },
  { id: "musik", name: "Musik & Konser", count: "1 event" },
  { id: "festival", name: "Festival & Kuliner", count: "0 event" },
  { id: "workshop", name: "Workshop & Kelas", count: "0 event" },
  { id: "seni", name: "Seni & Teater", count: "0 event" },
  { id: "olahraga", name: "Olahraga & Hangout", count: "0 event" },
];

export function makeTicketTypes(price) {
  return [
    {
      id: "early-bird",
      name: "Early Bird",
      price: Math.round(price * 0.8),
      originalPrice: price,
      ticketCount: 1,
      quota: 10,
      badge: "Hemat 20%",
      desc: "Harga spesial untuk pemesanan awal dengan kuota terbatas.",
      perks: ["Harga lebih hemat", "E-ticket dikirim otomatis", "Kuota terbatas"],
    },
    {
      id: "reguler",
      name: "Tiket Reguler",
      price,
      originalPrice: null,
      ticketCount: 1,
      quota: null,
      badge: "Paling Populer",
      desc: "Tiket standar dengan akses penuh sesuai jadwal event.",
      perks: ["Akses penuh ke area event", "E-ticket dikirim otomatis", "Bisa transfer ke teman"],
    },
    {
      id: "bundling",
      name: "Bundling Berdua",
      price: Math.round(price * 1.8),
      originalPrice: price * 2,
      ticketCount: 2,
      quota: 15,
      badge: "Hemat 10%",
      desc: "Beli dua tiket sekaligus untuk kamu dan temanmu.",
      perks: ["Termasuk 2 tiket", "Harga lebih hemat 10%", "E-ticket dikirim terpisah"],
    },
  ];
}

export const INITIAL_EVENTS = [
  {
    id: 1,
    slug: "jakarta-indie-music-vibes-2026",
    title: "Jakarta Indie Music Vibes 2026",
    category: "Musik & Konser",
    categoryKey: "musik",
    tags: ["Konser Indie", "Musik Live"],
    categoryColor: "bg-purple-100 text-purple-700 border-purple-200",
    badge: "Paling Diminati",
    image: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1600&q=80",
    alt: "Konser musik indie malam hari dengan gemerlap lampu panggung",
    day: "14",
    month: "DES",
    year: "2026",
    city: "Jakarta Selatan",
    venue: "Bengkel Space SCBD",
    address:
      "Bengkel Space, SCBD, Jakarta Selatan",
    location: { lat: -6.220338, lng: 106.80575 },
    time: "17.00 - 23.00 WIB",
    price: 185000,
    priceLabel: "185.000",
    ticketTypes: makeTicketTypes(185000),
    spotsLeft: 14,
    attendeesCount: "1.800+",
    host: "Kolektif Nada Nusantara",
    organizer: {
      name: "Kolektif Nada Nusantara",
      logo: "/images/organizers/soundwave.svg",
      tagline: "Komunitas musik indie Jakarta sejak 2018.",
      socials: [
        { name: "Instagram", icon: "instagram", href: "https://www.instagram.com/soundwaveproject" },
        { name: "TikTok", icon: "tiktok", href: "https://www.tiktok.com/@soundwaveproject" },
        { name: "YouTube", icon: "youtube", href: "https://www.youtube.com/@soundwaveproject" },
        { name: "Situs web", icon: "globe", href: "https://soundwaveproject.id" },
      ],
    },
    description: [
      "Satu malam penuh energi dari deretan band indie favorit Jakarta dan sekitarnya. Nikmati panggung utama dengan tata suara dan tata cahaya kelas festival, area kuliner, serta ruang komunitas untuk bertemu sesama penikmat musik lokal.",
      "Acara terbuka untuk penonton usia 12 tahun ke atas. Datanglah 30 menit sebelum jadwal mulai untuk antrean masuk dan pengambilan wristband. Di area venue tersedia food truck, ruang istirahat, toilet, dan titik first aid.",
      "Untuk pertama kalinya di Jakarta, 510 akan berdampingan dengan orkestra yang menyatukan dentuman modern rock dengan aransemen megah dan intens. Tiket presale mendapatkan akses masuk lebih awal serta kartu eksklusif berbentuk fisik.",
    ],
    highlights: [
      "6 band indie pilihan dalam satu panggung",
      "Area food truck, merch, dan vinyl market",
      "Foto booth 360 derajat gratis",
      "Akses masuk lebih awal untuk pemegang tiket presale",
    ],
    terms: [
      "Tiket resmi hanya dijual melalui LMI Event dan mitra penjualan resmi yang ditunjuk penyelenggara.",
      "Satu tiket berlaku untuk satu orang dan tidak dapat dipakai bergantian.",
      "Maksimal pembelian 5 tiket dalam satu transaksi.",
      "Penonton di bawah usia 12 tahun tidak diperkenankan memasuki area konser.",
      "Dilarang membawa senjata tajam, minuman beralkohol, kamera profesional, dan barang berbahaya lainnya.",
      "Tiket bersifat pribadi dan hanya dapat dipindahtangankan lewat menu Tiket Saya di akunmu.",
      "Penyelenggara berhak menolak masuk peserta yang melanggar ketentuan tanpa pengembalian dana.",
      "Line-up serta jadwal dapat berubah; informasi terbaru diumumkan lewat kanal resmi penyelenggara.",
      "Jika konser dibatalkan atau dijadwalkan ulang, dana dikembalikan 100% atau tiket tetap berlaku pada jadwal baru.",
    ],
  },
];

export function getEventBySlug(slug) {
  return INITIAL_EVENTS.find((event) => event.slug === slug) || null;
}
