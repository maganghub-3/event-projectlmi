/**
 * Sumber tunggal (single source of truth) daftar kategori & sub-kategori event LMI Event.
 * Dipakai bersama oleh Wizard Pembuatan Event EO, Profil Penyelenggara, Landing Page,
 * halaman Sub-Kategori, Tren Pencarian, Pratinjau Event, dan Cerita Event.
 */

export const EVENT_CATEGORIES = [
  {
    id: "musik",
    label: "Musik & Konser",
    subCategories: ["Konser", "Festival Musik", "Acoustic", "DJ / EDM"],
    color: "bg-purple-100 text-purple-700 border-purple-200",
    iconKey: "musik",
  },
  {
    id: "kajian",
    label: "Kajian & Amal",
    subCategories: [
      "Kajian Tematik",
      "Tabligh Akbar",
      "Dauroh & Pesantren Kilat",
      "Malam Amal / Charity",
      "Ramadhan Fair",
    ],
    color: "bg-emerald-100 text-emerald-800 border-emerald-200",
    iconKey: "kajian",
  },
  {
    id: "festival",
    label: "Festival & Kuliner",
    subCategories: ["Kuliner", "Budaya", "Pasar Kreatif", "Bazar UMKM"],
    color: "bg-amber-100 text-amber-800 border-amber-200",
    iconKey: "festival",
  },
  {
    id: "workshop",
    label: "Workshop & Kelas",
    subCategories: ["Kelas", "Seminar", "Pelatihan", "Masterclass", "Bootcamp"],
    color: "bg-sky-100 text-sky-700 border-sky-200",
    iconKey: "workshop",
  },
  {
    id: "konferensi",
    label: "Konferensi & Bisnis",
    subCategories: [
      "Konferensi & Summit",
      "Expo & Pameran Bisnis",
      "Job Fair & Karir",
      "Networking & Forum",
    ],
    color: "bg-indigo-100 text-indigo-700 border-indigo-200",
    iconKey: "konferensi",
  },
  {
    id: "olahraga",
    label: "Olahraga & Lari",
    subCategories: [
      "Lari / Fun Run",
      "Padel & Badminton",
      "Yoga & Wellness",
      "Gowes & Outdoor",
      "Komunitas Olahraga",
    ],
    color: "bg-teal-100 text-teal-800 border-teal-200",
    iconKey: "olahraga",
  },
  {
    id: "kompetisi",
    label: "Kompetisi & Turnamen",
    subCategories: [
      "E-Sports",
      "Turnamen Olahraga",
      "Olimpiade & Cerdas Cermat",
      "Hackathon",
      "Lomba Kreatif",
    ],
    color: "bg-orange-100 text-orange-800 border-orange-200",
    iconKey: "kompetisi",
  },
  {
    id: "hiburan",
    label: "Komedi & Talkshow",
    subCategories: [
      "Stand-Up Comedy",
      "Podcast Live",
      "Fan Meeting",
      "Bedah Buku & Signing",
    ],
    color: "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
    iconKey: "hiburan",
  },
  {
    id: "seni",
    label: "Seni & Pameran",
    subCategories: [
      "Pameran Seni",
      "Teater & Pertunjukan",
      "Pemutaran Film",
      "Fotografi",
    ],
    color: "bg-rose-100 text-rose-700 border-rose-200",
    iconKey: "seni",
  },
  {
    id: "keluarga",
    label: "Anak & Keluarga",
    subCategories: [
      "Lomba Anak",
      "Playdate & Sensory",
      "Parenting",
      "Pertunjukan Keluarga",
      "Family Camp",
    ],
    color: "bg-pink-100 text-pink-700 border-pink-200",
    iconKey: "keluarga",
  },
  {
    id: "wisata",
    label: "Wisata & Open Trip",
    subCategories: [
      "Walking Tour",
      "Open Trip",
      "Camping & Glamping",
      "Retret & Healing",
    ],
    color: "bg-cyan-100 text-cyan-800 border-cyan-200",
    iconKey: "wisata",
  },
  {
    id: "kampus",
    label: "Kampus & Reuni",
    subCategories: [
      "Pensi Sekolah / Kampus",
      "Seminar Nasional",
      "Dies Natalis",
      "Reuni Akbar",
    ],
    color: "bg-violet-100 text-violet-700 border-violet-200",
    iconKey: "kampus",
  },
  {
    id: "relawan",
    label: "Relawan & Sosial",
    subCategories: [
      "Aksi Relawan",
      "Donor Darah",
      "Bakti Sosial",
      "Lingkungan & Tanam Pohon",
    ],
    color: "bg-lime-100 text-lime-800 border-lime-200",
    iconKey: "relawan",
  },
];

export const EVENT_SUB_CATEGORIES = {
  ...Object.fromEntries(
    EVENT_CATEGORIES.map((category) => [category.id, category.subCategories])
  ),
  // Fallback kompatibilitas draft lama yang sempat memakai kategori "presale"
  presale: ["Presale Tiket", "Early Access", "Pre-order", "Pre-registration"],
};

export const EVENT_CATEGORY_COLORS = {
  ...Object.fromEntries(
    EVENT_CATEGORIES.map((category) => [category.id, category.color])
  ),
  presale: "bg-brand-50 text-brand-700 border-brand-200",
};

export const EVENT_CATEGORY_LABELS = {
  ...Object.fromEntries(
    EVENT_CATEGORIES.map((category) => [category.id, category.label])
  ),
  presale: "Presale",
};

export const EVENT_CATEGORY_BY_LABEL = {
  ...Object.fromEntries(
    EVENT_CATEGORIES.map((category) => [category.label, category.id])
  ),
  "Olahraga & Komunitas": "olahraga",
  "Olahraga & Hangout": "olahraga",
  "Seni & Teater": "seni",
};
