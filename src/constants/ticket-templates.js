/**
 * Template tiket & rekomendasi benefit (perks) untuk 13 kategori event LMI Event.
 * Dipakai oleh Wizard Pembuatan Event EO (Langkah 3: Tiket) agar EO dapat
 * menyiapkan struktur tier tiket dan daftar benefit secara cepat (1 klik) namun
 * tetap bebas mengubah harga, kuota, jadwal, dan benefit sesuai kebutuhan.
 *
 * TODO (Backend):
 * - Jika nanti daftar template dikelola dari CMS / Super Admin, ganti pembacaan
 *   konstanta ini dengan fetch ke GET /api/ticket-templates?categoryId=...
 */

export const QUICK_MERCHANDISE_PRESETS = [
  {
    id: "merch-kaos-dewasa",
    name: "Kaos / Jersey Official",
    variantLabel: "Ukuran",
    variants: ["S", "M", "L", "XL", "XXL"],
    required: true,
  },
  {
    id: "merch-jersey-lari",
    name: "Jersey Race Pack",
    variantLabel: "Ukuran Jersey",
    variants: ["XS", "S", "M", "L", "XL", "XXL"],
    required: true,
  },
  {
    id: "merch-rompi-relawan",
    name: "Rompi / Kaos Relawan",
    variantLabel: "Ukuran",
    variants: ["S", "M", "L", "XL", "XXL"],
    required: true,
  },
  {
    id: "merch-kaos-anak",
    name: "Kaos Aktivitas Anak",
    variantLabel: "Ukuran Anak",
    variants: ["Kids S", "Kids M", "Kids L", "Kids XL"],
    required: true,
  },
];

export const COMMON_ATTENDEE_FIELD_PRESETS = [
  {
    id: "emergency_contact",
    label: "Kontak Darurat (Nama & No. HP)",
    type: "text",
    placeholder: "Contoh: Budi Santoso (0812-xxxx-xxxx)",
    options: [],
    required: true,
  },
  {
    id: "bib_name",
    label: "Nama di Nomor BIB",
    type: "text",
    placeholder: "Maks. 12 karakter, mis. RIZKY",
    options: [],
    required: false,
  },
  {
    id: "organization",
    label: "Perusahaan / Instansi / Kampus",
    type: "text",
    placeholder: "Contoh: PT Nusantara / Universitas Airlangga",
    options: [],
    required: true,
  },
  {
    id: "job_title",
    label: "Jabatan / Peran",
    type: "text",
    placeholder: "Contoh: Product Manager / Mahasiswa",
    options: [],
    required: false,
  },
  {
    id: "team_name",
    label: "Nama Tim / Klub",
    type: "text",
    placeholder: "Contoh: Garuda FC / Tim Svara",
    options: [],
    required: true,
  },
  {
    id: "community_origin",
    label: "Asal Majelis / Komunitas",
    type: "text",
    placeholder: "Contoh: Pemuda Hijrah Surabaya",
    options: [],
    required: false,
  },
  {
    id: "batch_year",
    label: "NIM / NIS / Tahun Angkatan",
    type: "text",
    placeholder: "Contoh: Angkatan 2018",
    options: [],
    required: true,
  },
  {
    id: "child_age",
    label: "Nama & Usia Anak",
    type: "text",
    placeholder: "Contoh: Aisyah (7 tahun)",
    options: [],
    required: true,
  },
  {
    id: "food_allergy",
    label: "Alergi / Catatan Kesehatan",
    type: "text",
    placeholder: "Tulis '-' jika tidak ada",
    options: [],
    required: false,
  },
  {
    id: "meeting_point",
    label: "Titik Jemput (Meeting Point)",
    type: "select",
    placeholder: "Pilih titik jemput",
    options: ["Titik Jemput A (Pusat Kota)", "Titik Jemput B (Stasiun / Terminal)", "Langsung di Lokasi"],
    required: true,
  },
  {
    id: "volunteer_division",
    label: "Minat Divisi Relawan",
    type: "select",
    placeholder: "Pilih divisi",
    options: ["Lapangan & Logistik", "Dokumentasi & Media", "Medis & P3K", "Registrasi & Peserta"],
    required: true,
  },
];

const FIELD_MAP = Object.fromEntries(
  COMMON_ATTENDEE_FIELD_PRESETS.map((field) => [field.id, field])
);

const pickFields = (...ids) =>
  ids
    .map((id) => FIELD_MAP[id])
    .filter(Boolean)
    .map((field) => ({ ...field, options: [...(field.options || [])] }));

const DEFAULT_TEMPLATE = {
  summary:
    "Struktur tiket umum dengan opsi harga awal, reguler, dan paket hemat berdua.",
  suggestedBenefits: [
    "Akses penuh area acara",
    "E-ticket QR dikirim otomatis",
    "Bisa dipindahtangankan",
    "Snack & minuman",
    "E-sertifikat",
    "Merchandise resmi",
  ],
  suggestedAttendeeFieldIds: ["organization", "emergency_contact", "food_allergy"],
  presetTickets: [
    {
      name: "Early Bird",
      description: "Harga spesial untuk pendaftar awal dengan kuota terbatas.",
      price: 75000,
      admits: 1,
      stageGroup: "Umum",
      quotaWeight: 0.25,
      maxPerOrder: 4,
      benefits: ["Harga lebih hemat", "Akses penuh area acara", "E-ticket QR otomatis"],
    },
    {
      name: "Reguler",
      description: "Tiket standar dengan akses penuh sesuai jadwal acara.",
      price: 100000,
      admits: 1,
      stageGroup: "Umum",
      quotaWeight: 0.55,
      maxPerOrder: 4,
      benefits: ["Akses penuh area acara", "E-ticket QR otomatis"],
    },
    {
      name: "Bundling Berdua",
      description: "Paket hemat 2 tiket sekaligus untuk datang bersama teman.",
      price: 180000,
      admits: 2,
      stageGroup: "",
      quotaWeight: 0.2,
      maxPerOrder: 2,
      benefits: ["Termasuk 2 e-ticket", "Lebih hemat 10%", "Akses penuh area acara"],
    },
  ],
};

export const CATEGORY_TICKET_TEMPLATES = {
  musik: {
    summary:
      "Cocok untuk konser & festival musik: seri bertahap Festival, area VIP, dan bundling berdua.",
    suggestedBenefits: [
      "Akses panggung utama",
      "Fast-track gate masuk",
      "Area depan panggung",
      "Lanyard & wristband eksklusif",
      "Akses soundcheck",
      "Sesi foto / Meet & Greet",
      "Voucher minuman",
      "Merchandise resmi",
    ],
    presetTickets: [
      {
        name: "Early Bird Festival",
        description: "Harga hemat tahap awal untuk area festival.",
        price: 150000,
        admits: 1,
        stageGroup: "Festival",
        quotaWeight: 0.25,
        maxPerOrder: 4,
        benefits: ["Akses panggung utama", "Wristband resmi", "E-ticket QR otomatis"],
      },
      {
        name: "Festival Reguler",
        description: "Tiket standar area festival dengan akses seluruh panggung.",
        price: 200000,
        admits: 1,
        stageGroup: "Festival",
        quotaWeight: 0.45,
        maxPerOrder: 4,
        benefits: ["Akses panggung utama", "Wristband resmi", "Area kuliner & merch"],
      },
      {
        name: "VIP Standing",
        description: "Jalur masuk khusus dan zona menonton dekat panggung.",
        price: 375000,
        admits: 1,
        stageGroup: "VIP",
        quotaWeight: 0.15,
        maxPerOrder: 2,
        benefits: [
          "Area depan panggung",
          "Fast-track gate masuk",
          "Lanyard & wristband eksklusif",
          "Voucher minuman",
        ],
      },
      {
        name: "Bundling Berdua",
        description: "Hemat beli 2 tiket Festival sekaligus.",
        price: 360000,
        admits: 2,
        stageGroup: "",
        quotaWeight: 0.15,
        maxPerOrder: 2,
        benefits: ["Termasuk 2 e-ticket", "Lebih hemat 10%", "Akses panggung utama"],
      },
    ],
  },

  kajian: {
    summary:
      "Dirancang untuk kajian, tabligh akbar, & malam amal: pemisahan kuota Ikhwan/Akhwat, VIP, dan paket keluarga.",
    suggestedBenefits: [
      "Zona khusus Ikhwan",
      "Zona khusus Akhwat",
      "Akses zona depan panggung",
      "Buku ringkasan materi",
      "Goodie bag kajian",
      "Snack box / takjil",
      "E-sertifikat dauroh",
      "Akses rekaman kajian",
    ],
    suggestedAttendeeFieldIds: ["community_origin", "organization"],
    presetTickets: [
      {
        name: "Reguler Ikhwan",
        description: "Tiket peserta laki-laki pada zona khusus Ikhwan.",
        price: 0,
        admits: 1,
        stageGroup: "Ikhwan",
        quotaWeight: 0.35,
        maxPerOrder: 4,
        benefits: ["Zona khusus Ikhwan", "E-ticket QR otomatis"],
      },
      {
        name: "Reguler Akhwat",
        description: "Tiket peserta perempuan pada zona khusus Akhwat.",
        price: 0,
        admits: 1,
        stageGroup: "Akhwat",
        quotaWeight: 0.35,
        maxPerOrder: 4,
        benefits: ["Zona khusus Akhwat", "E-ticket QR otomatis"],
      },
      {
        name: "VIP + Goodie Bag",
        description: "Kursi zona depan dilengkapi buku materi dan snack box.",
        price: 75000,
        admits: 1,
        stageGroup: "VIP",
        quotaWeight: 0.15,
        maxPerOrder: 4,
        benefits: [
          "Akses zona depan panggung",
          "Buku ringkasan materi",
          "Goodie bag kajian",
          "Snack box / takjil",
        ],
      },
      {
        name: "Paket Keluarga (4 Orang)",
        description: "Pendaftaran satu keluarga sekaligus dalam 1 transaksi.",
        price: 120000,
        admits: 4,
        stageGroup: "",
        quotaWeight: 0.15,
        maxPerOrder: 2,
        benefits: ["Termasuk 4 e-ticket terpisah", "Snack box / takjil", "Goodie bag kajian"],
      },
    ],
  },

  festival: {
    summary:
      "Cocok untuk festival kuliner, bazar UMKM, & pasar kreatif dengan opsi voucher jajan dan rombongan.",
    suggestedBenefits: [
      "Akses seluruh area festival",
      "Voucher kuliner / tenant",
      "Akses panggung hiburan",
      "Kupon doorprize",
      "Parkir prioritas",
      "Tote bag festival",
    ],
    presetTickets: [
      {
        name: "Tiket Masuk (1 Hari)",
        description: "Akses masuk penuh ke seluruh area bazar dan panggung hiburan.",
        price: 35000,
        admits: 1,
        stageGroup: "Masuk",
        quotaWeight: 0.45,
        maxPerOrder: 5,
        benefits: ["Akses seluruh area festival", "Akses panggung hiburan", "Kupon doorprize"],
      },
      {
        name: "Tiket + Voucher Jajan",
        description: "Termasuk tiket masuk dan voucher belanja kuliner senilai Rp 50.000.",
        price: 75000,
        admits: 1,
        stageGroup: "Voucher",
        quotaWeight: 0.35,
        maxPerOrder: 4,
        benefits: [
          "Akses seluruh area festival",
          "Voucher kuliner Rp 50.000",
          "Kupon doorprize",
        ],
      },
      {
        name: "Paket Rombongan (4 Orang)",
        description: "Tiket masuk hemat untuk 4 orang sekaligus.",
        price: 120000,
        admits: 4,
        stageGroup: "",
        quotaWeight: 0.2,
        maxPerOrder: 2,
        benefits: ["Termasuk 4 e-ticket", "Akses seluruh area festival", "Kupon doorprize"],
      },
    ],
  },

  workshop: {
    summary:
      "Dirancang untuk kelas, pelatihan, & seminar dengan pilihan reguler, VIP mentoring, dan akses online.",
    suggestedBenefits: [
      "E-sertifikat resmi",
      "Modul & slide materi PDF",
      "Starter kit / alat praktik",
      "Coffee break & makan siang",
      "Rekaman video kelas",
      "Akses grup diskusi alumni",
      "Sesi mentoring langsung",
    ],
    suggestedAttendeeFieldIds: ["organization", "job_title", "food_allergy"],
    presetTickets: [
      {
        name: "Early Bird Peserta",
        description: "Harga spesial pendaftaran awal peserta workshop.",
        price: 125000,
        admits: 1,
        stageGroup: "Peserta",
        quotaWeight: 0.25,
        maxPerOrder: 3,
        benefits: ["E-sertifikat resmi", "Modul & slide materi PDF", "Coffee break & makan siang"],
      },
      {
        name: "Peserta Reguler",
        description: "Akses penuh sesi praktik tatap muka beserta modul.",
        price: 175000,
        admits: 1,
        stageGroup: "Peserta",
        quotaWeight: 0.45,
        maxPerOrder: 4,
        benefits: [
          "E-sertifikat resmi",
          "Modul & slide materi PDF",
          "Starter kit / alat praktik",
          "Coffee break & makan siang",
        ],
      },
      {
        name: "VIP + Rekaman & Mentoring",
        description: "Kursi depan, sesi konsultasi langsung, dan akses rekaman video.",
        price: 300000,
        admits: 1,
        stageGroup: "VIP",
        quotaWeight: 0.15,
        maxPerOrder: 2,
        benefits: [
          "Sesi mentoring langsung",
          "Rekaman video kelas",
          "Starter kit / alat praktik",
          "E-sertifikat resmi",
        ],
      },
      {
        name: "Akses Online (Live)",
        description: "Ikuti kelas secara daring lengkap dengan e-sertifikat dan rekaman.",
        price: 75000,
        admits: 1,
        stageGroup: "Online",
        quotaWeight: 0.15,
        maxPerOrder: 4,
        benefits: ["Akses live streaming", "Modul & slide materi PDF", "E-sertifikat resmi"],
      },
    ],
  },

  konferensi: {
    summary:
      "Cocok untuk summit, expo bisnis, & forum profesional: Visitor Pass, Conference Pass, VIP Networking, dan Korporat.",
    suggestedBenefits: [
      "Akses seluruh sesi keynote",
      "ID Card & lanyard eksklusif",
      "Conference kit (notebook & tumbler)",
      "Networking lunch",
      "Akses materi & rekaman",
      "Business matching lounge",
      "E-sertifikat kehadiran",
    ],
    suggestedAttendeeFieldIds: ["organization", "job_title"],
    presetTickets: [
      {
        name: "Visitor Pass (Area Expo)",
        description: "Akses kunjungan ke area pameran dan booth mitra.",
        price: 0,
        admits: 1,
        stageGroup: "Expo",
        quotaWeight: 0.3,
        maxPerOrder: 4,
        benefits: ["Akses area expo & pameran", "E-ticket QR otomatis"],
        attendeeFields: pickFields("organization"),
      },
      {
        name: "Conference Pass",
        description: "Akses seluruh sesi pembicara utama dan panel diskusi.",
        price: 350000,
        admits: 1,
        stageGroup: "Conference",
        quotaWeight: 0.4,
        maxPerOrder: 5,
        benefits: [
          "Akses seluruh sesi keynote",
          "ID Card & lanyard eksklusif",
          "Conference kit (notebook & tumbler)",
          "E-sertifikat kehadiran",
        ],
        attendeeFields: pickFields("organization", "job_title"),
      },
      {
        name: "VIP Networking Pass",
        description: "Akses lounge eksekutif, networking lunch, dan rekaman penuh.",
        price: 750000,
        admits: 1,
        stageGroup: "VIP",
        quotaWeight: 0.15,
        maxPerOrder: 3,
        benefits: [
          "Akses seluruh sesi keynote",
          "Networking lunch",
          "Business matching lounge",
          "Akses materi & rekaman",
        ],
      },
      {
        name: "Paket Korporat (5 Orang)",
        description: "Harga spesial delegasi perusahaan atau instansi untuk 5 peserta.",
        price: 1500000,
        admits: 5,
        stageGroup: "",
        quotaWeight: 0.15,
        maxPerOrder: 3,
        benefits: [
          "Termasuk 5 Conference Pass",
          "ID Card & lanyard eksklusif",
          "Conference kit (notebook & tumbler)",
        ],
      },
    ],
  },

  olahraga: {
    summary:
      "Dirancang untuk fun run, race lari, padel, & gowes: kategori jarak 5K/10K dan paket komunitas lengkap dengan race pack.",
    suggestedBenefits: [
      "Race Pack (Jersey + Nomor BIB)",
      "Medali Finisher",
      "Timing chip catatan waktu",
      "Water station & refreshment",
      "E-sertifikat finisher",
      "Dokumentasi foto lari",
      "Asuransi peserta",
    ],
    suggestedAttendeeFieldIds: ["emergency_contact", "bib_name", "food_allergy"],
    presetTickets: [
      {
        name: "5K Fun Run",
        description: "Kategori lari santai 5 kilometer lengkap dengan jersey dan medali finisher.",
        price: 185000,
        admits: 1,
        stageGroup: "5K",
        quotaWeight: 0.5,
        maxPerOrder: 4,
        benefits: [
          "Race Pack (Jersey + Nomor BIB)",
          "Medali Finisher",
          "Water station & refreshment",
          "E-sertifikat finisher",
        ],
        includedItems: [
          {
            id: "inc-jersey-5k",
            name: "Jersey Race Pack 5K",
            variantLabel: "Ukuran Jersey",
            variants: ["XS", "S", "M", "L", "XL", "XXL"],
            required: true,
          },
        ],
        attendeeFields: pickFields("emergency_contact", "bib_name"),
      },
      {
        name: "10K Race",
        description: "Kategori kompetisi 10 kilometer dengan timing chip resmi.",
        price: 265000,
        admits: 1,
        stageGroup: "10K",
        quotaWeight: 0.3,
        maxPerOrder: 4,
        benefits: [
          "Race Pack (Jersey + Nomor BIB)",
          "Timing chip catatan waktu",
          "Medali Finisher",
          "Dokumentasi foto lari",
        ],
        includedItems: [
          {
            id: "inc-jersey-10k",
            name: "Jersey Race Pack 10K",
            variantLabel: "Ukuran Jersey",
            variants: ["XS", "S", "M", "L", "XL", "XXL"],
            required: true,
          },
        ],
        attendeeFields: pickFields("emergency_contact", "bib_name"),
      },
      {
        name: "Paket Komunitas 5K (4 Orang)",
        description: "Daftar bareng 4 pelari lebih hemat untuk kategori 5K.",
        price: 680000,
        admits: 4,
        stageGroup: "",
        quotaWeight: 0.2,
        maxPerOrder: 2,
        benefits: [
          "4 Race Pack (Jersey + Nomor BIB)",
          "4 Medali Finisher",
          "Water station & refreshment",
        ],
        includedItems: [
          {
            id: "inc-jersey-komunitas",
            name: "Jersey Race Pack 5K",
            variantLabel: "Ukuran Jersey",
            variants: ["XS", "S", "M", "L", "XL", "XXL"],
            required: true,
          },
        ],
        attendeeFields: pickFields("emergency_contact", "community_origin"),
      },
    ],
  },

  kompetisi: {
    summary:
      "Cocok untuk turnamen e-sports, padel/futsal, olimpiade, & lomba kreatif: slot individu, pendaftaran tim, dan penonton.",
    suggestedBenefits: [
      "Slot bertanding resmi",
      "E-sertifikat peserta",
      "Peluang hadiah & piala",
      "ID Card / Jersey peserta",
      "Air mineral & snack atlet",
      "Akses area tribun penonton",
    ],
    suggestedAttendeeFieldIds: ["team_name", "organization", "emergency_contact"],
    presetTickets: [
      {
        name: "Pendaftaran Individu",
        description: "Slot peserta perorangan untuk kategori solo.",
        price: 75000,
        admits: 1,
        stageGroup: "Solo",
        quotaWeight: 0.3,
        maxPerOrder: 2,
        benefits: ["Slot bertanding resmi", "E-sertifikat peserta", "Peluang hadiah & piala"],
        attendeeFields: pickFields("organization"),
      },
      {
        name: "Pendaftaran Tim (5 Pemain)",
        description: "1 paket pendaftaran tim mencakup 5 e-ticket anggota tim.",
        price: 300000,
        admits: 5,
        stageGroup: "",
        quotaWeight: 0.4,
        maxPerOrder: 1,
        benefits: [
          "Slot bertanding resmi (1 tim)",
          "5 e-ticket anggota tim",
          "E-sertifikat peserta",
          "Air mineral & snack atlet",
        ],
        includedItems: [
          {
            id: "inc-jersey-tim",
            name: "Jersey Turnamen",
            variantLabel: "Ukuran Jersey",
            variants: ["S", "M", "L", "XL", "XXL"],
            required: true,
          },
        ],
        attendeeFields: pickFields("team_name", "organization"),
      },
      {
        name: "Tiket Penonton / Suporter",
        description: "Akses masuk area tribun untuk menyaksikan pertandingan.",
        price: 25000,
        admits: 1,
        stageGroup: "Penonton",
        quotaWeight: 0.3,
        maxPerOrder: 5,
        benefits: ["Akses area tribun penonton", "E-ticket QR otomatis"],
      },
    ],
  },

  hiburan: {
    summary:
      "Cocok untuk stand-up comedy, live podcast, & fan meeting dengan pembagian zona kursi dan benefit Meet & Greet.",
    suggestedBenefits: [
      "Kursi zona reguler",
      "Kursi zona depan (CAT 1)",
      "Sesi foto / Hi-Touch",
      "Poster / buku bertanda tangan",
      "Sesi Q&A eksklusif",
      "Akses masuk prioritas",
    ],
    presetTickets: [
      {
        name: "Reguler (CAT 2)",
        description: "Area duduk standar dengan pandangan jelas ke panggung.",
        price: 120000,
        admits: 1,
        stageGroup: "CAT 2",
        quotaWeight: 0.55,
        maxPerOrder: 4,
        benefits: ["Kursi zona reguler", "E-ticket QR otomatis"],
      },
      {
        name: "VIP (CAT 1 Depan)",
        description: "Kursi barisan depan lebih dekat dengan pengisi acara.",
        price: 225000,
        admits: 1,
        stageGroup: "CAT 1",
        quotaWeight: 0.3,
        maxPerOrder: 4,
        benefits: ["Kursi zona depan (CAT 1)", "Akses masuk prioritas"],
      },
      {
        name: "VVIP + Meet & Greet",
        description: "Baris terdepan disertai sesi foto dan merchandise bertanda tangan.",
        price: 450000,
        admits: 1,
        stageGroup: "VVIP",
        quotaWeight: 0.15,
        maxPerOrder: 2,
        benefits: [
          "Kursi zona depan (CAT 1)",
          "Sesi foto / Hi-Touch",
          "Poster / buku bertanda tangan",
        ],
      },
    ],
  },

  seni: {
    summary:
      "Dirancang untuk pameran seni, teater, pemutaran film, & fotografi dengan tarif umum, pelajar, dan kurator tour.",
    suggestedBenefits: [
      "Akses seluruh ruang galeri",
      "Booklet / katalog pameran",
      "Tur berpemandu bersama kurator",
      "Akses malam pembukaan",
      "Diskusi pasca-pertunjukan",
    ],
    presetTickets: [
      {
        name: "Tiket Umum",
        description: "Akses penuh mengunjungi seluruh ruang pameran atau pertunjukan.",
        price: 60000,
        admits: 1,
        stageGroup: "Umum",
        quotaWeight: 0.55,
        maxPerOrder: 5,
        benefits: ["Akses seluruh ruang galeri", "E-ticket QR otomatis"],
      },
      {
        name: "Pelajar / Mahasiswa",
        description: "Tarif khusus pelajar dan mahasiswa (tunjukkan kartu saat check-in).",
        price: 35000,
        admits: 1,
        stageGroup: "Pelajar",
        quotaWeight: 0.25,
        maxPerOrder: 2,
        benefits: ["Akses seluruh ruang galeri", "Harga khusus pelajar"],
      },
      {
        name: "VIP + Kurator Tour",
        description: "Termasuk booklet katalog pameran dan sesi tur bersama kurator.",
        price: 150000,
        admits: 1,
        stageGroup: "VIP",
        quotaWeight: 0.2,
        maxPerOrder: 2,
        benefits: [
          "Akses seluruh ruang galeri",
          "Booklet / katalog pameran",
          "Tur berpemandu bersama kurator",
        ],
      },
    ],
  },

  keluarga: {
    summary:
      "Cocok untuk lomba anak, playdate, parenting, & family camp dengan paket 1 Anak + 1 Pendamping dan paket keluarga.",
    suggestedBenefits: [
      "Activity kit anak",
      "Snack & minuman anak",
      "E-sertifikat / medali anak",
      "Area bermain ramah anak",
      "Akses sesi parenting",
      "Dokumentasi foto kegiatan",
    ],
    suggestedAttendeeFieldIds: ["child_age", "food_allergy", "emergency_contact"],
    presetTickets: [
      {
        name: "Paket 1 Anak + 1 Pendamping",
        description: "Mencakup 1 tiket anak (termasuk activity kit) dan 1 orang tua pendamping.",
        price: 125000,
        admits: 2,
        stageGroup: "",
        quotaWeight: 0.5,
        maxPerOrder: 2,
        benefits: [
          "Activity kit anak",
          "Snack & minuman anak",
          "E-sertifikat / medali anak",
        ],
        includedItems: [
          {
            id: "inc-kaos-anak",
            name: "Kaos Aktivitas Anak",
            variantLabel: "Ukuran Anak",
            variants: ["Kids S", "Kids M", "Kids L", "Kids XL"],
            required: true,
          },
        ],
        attendeeFields: pickFields("child_age", "food_allergy"),
      },
      {
        name: "Tambahan Pendamping Dewasa",
        description: "Tiket masuk tambahan untuk anggota keluarga dewasa.",
        price: 45000,
        admits: 1,
        stageGroup: "Pendamping",
        quotaWeight: 0.25,
        maxPerOrder: 4,
        benefits: ["Akses seluruh area acara", "Akses sesi parenting"],
      },
      {
        name: "Paket Keluarga (4 Orang)",
        description: "Paket hemat untuk 2 anak dan 2 orang tua sekaligus.",
        price: 220000,
        admits: 4,
        stageGroup: "",
        quotaWeight: 0.25,
        maxPerOrder: 2,
        benefits: [
          "2 Activity kit anak",
          "Snack & minuman anak",
          "Dokumentasi foto kegiatan",
        ],
      },
    ],
  },

  wisata: {
    summary:
      "Cocok untuk walking tour, open trip, camping, & retret: pilihan meeting point dan paket rombongan privat.",
    suggestedBenefits: [
      "Transportasi PP sesuai titik jemput",
      "Tiket masuk destinasi wisata",
      "Pemandu / Tour Leader berpengalaman",
      "Konsumsi sesuai itinerary",
      "Dokumentasi foto perjalanan",
      "Asuransi perjalanan",
    ],
    suggestedAttendeeFieldIds: ["meeting_point", "emergency_contact", "food_allergy"],
    presetTickets: [
      {
        name: "Open Trip (Per Orang)",
        description: "Gabung rombongan terbuka lengkap dengan pemandu dan konsumsi.",
        price: 250000,
        admits: 1,
        stageGroup: "OpenTrip",
        quotaWeight: 0.65,
        maxPerOrder: 4,
        benefits: [
          "Tiket masuk destinasi wisata",
          "Pemandu / Tour Leader berpengalaman",
          "Konsumsi sesuai itinerary",
          "Dokumentasi foto perjalanan",
        ],
        attendeeFields: pickFields("meeting_point", "emergency_contact"),
      },
      {
        name: "Paket Rombongan Privat (4 Orang)",
        description: "Keberangkatan grup khusus untuk 4 orang dengan harga lebih hemat.",
        price: 920000,
        admits: 4,
        stageGroup: "",
        quotaWeight: 0.35,
        maxPerOrder: 2,
        benefits: [
          "Termasuk 4 peserta",
          "Transportasi PP sesuai titik jemput",
          "Pemandu / Tour Leader berpengalaman",
          "Dokumentasi foto perjalanan",
        ],
      },
    ],
  },

  kampus: {
    summary:
      "Cocok untuk pensi SMA, seminar mahasiswa, dies natalis, & reuni akbar: pemisahan tarif internal/alumni dan umum.",
    suggestedBenefits: [
      "Akses penuh rangkaian acara",
      "Kaos reuni / pensi resmi",
      "Kupon konsumsi",
      "Lanyard & souvenir angkatan",
      "E-sertifikat kegiatan",
      "Akses galeri dokumentasi",
    ],
    suggestedAttendeeFieldIds: ["batch_year", "organization"],
    presetTickets: [
      {
        name: "Internal (Mahasiswa / Alumni)",
        description: "Tarif khusus sivitas akademika, pelajar, atau alumni.",
        price: 65000,
        admits: 1,
        stageGroup: "Internal",
        quotaWeight: 0.5,
        maxPerOrder: 4,
        benefits: ["Akses penuh rangkaian acara", "Kupon konsumsi", "E-sertifikat kegiatan"],
        includedItems: [
          {
            id: "inc-kaos-kampus",
            name: "Kaos Acara / Reuni",
            variantLabel: "Ukuran Kaos",
            variants: ["S", "M", "L", "XL", "XXL"],
            required: true,
          },
        ],
        attendeeFields: pickFields("batch_year"),
      },
      {
        name: "Umum / Eksternal",
        description: "Tiket terbuka untuk peserta dari luar sekolah/kampus.",
        price: 95000,
        admits: 1,
        stageGroup: "Umum",
        quotaWeight: 0.3,
        maxPerOrder: 4,
        benefits: ["Akses penuh rangkaian acara", "Kupon konsumsi"],
      },
      {
        name: "Paket Angkatan (4 Orang)",
        description: "Daftar bersama teman satu angkatan lebih hemat.",
        price: 240000,
        admits: 4,
        stageGroup: "",
        quotaWeight: 0.2,
        maxPerOrder: 2,
        benefits: ["Termasuk 4 e-ticket", "Kupon konsumsi", "Lanyard & souvenir angkatan"],
      },
    ],
  },

  relawan: {
    summary:
      "Cocok untuk aksi sosial, donor darah, & kegiatan lingkungan: tiket relawan gratis, paket atribut, dan donatur virtual.",
    suggestedBenefits: [
      "E-sertifikat pengabdian (SKPI)",
      "Rompi / kaos relawan",
      "Konsumsi & air minum lapangan",
      "ID Card relawan",
      "Asuransi kegiatan",
      "Laporan dampak aksi sosial",
    ],
    suggestedAttendeeFieldIds: ["volunteer_division", "emergency_contact", "food_allergy"],
    presetTickets: [
      {
        name: "Relawan Lapangan",
        description: "Pendaftaran gratis untuk relawan yang hadir langsung di lokasi aksi.",
        price: 0,
        admits: 1,
        stageGroup: "Relawan",
        quotaWeight: 0.55,
        maxPerOrder: 2,
        benefits: [
          "E-sertifikat pengabdian (SKPI)",
          "Konsumsi & air minum lapangan",
          "ID Card relawan",
        ],
        attendeeFields: pickFields("volunteer_division", "emergency_contact"),
      },
      {
        name: "Relawan + Paket Atribut",
        description: "Kontribusi atribut resmi berupa rompi/kaos relawan untuk hari-H.",
        price: 85000,
        admits: 1,
        stageGroup: "Atribut",
        quotaWeight: 0.3,
        maxPerOrder: 2,
        benefits: [
          "Rompi / kaos relawan",
          "E-sertifikat pengabdian (SKPI)",
          "Konsumsi & air minum lapangan",
        ],
        includedItems: [
          {
            id: "inc-rompi-relawan",
            name: "Rompi / Kaos Relawan",
            variantLabel: "Ukuran",
            variants: ["S", "M", "L", "XL", "XXL"],
            required: true,
          },
        ],
        attendeeFields: pickFields("volunteer_division", "emergency_contact"),
      },
      {
        name: "Donatur Virtual (Tanpa Hadir)",
        description: "Ikut mendanai logistik aksi sosial meski tidak bisa hadir langsung.",
        price: 50000,
        admits: 1,
        stageGroup: "Donatur",
        quotaWeight: 0.15,
        maxPerOrder: 5,
        benefits: ["Laporan dampak aksi sosial", "E-sertifikat apresiasi donatur"],
      },
    ],
  },
};

export function getTicketTemplateForCategory(categoryId) {
  const base = CATEGORY_TICKET_TEMPLATES[categoryId] || DEFAULT_TEMPLATE;
  const fieldIds =
    base.suggestedAttendeeFieldIds || DEFAULT_TEMPLATE.suggestedAttendeeFieldIds;
  return {
    ...base,
    suggestedAttendeeFields: pickFields(...fieldIds),
  };
}

function formatLocalDateTime(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function parseLocalDateTimeMs(value) {
  if (!value) return NaN;
  const text = String(value).slice(0, 16);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return NaN;
  return Date.parse(`${text}:00Z`);
}

/**
 * Menghasilkan daftar objek tiket siap pakai dari template kategori sambil
 * menyesuaikan kuota agar tidak melampaui kapasitas acara (`capacity`) dan
 * membagi periode jual agar tidak tumpang tindih pada `stageGroup` yang sama.
 */
export function buildTicketsFromCategoryTemplate(
  categoryId,
  {
    capacity = 100,
    saleStart = "",
    saleEnd = "",
    makeId = (idx) => `tt-tpl-${idx + 1}`,
    sortOffset = 0,
  } = {}
) {
  const template = getTicketTemplateForCategory(categoryId);
  const safeCapacity = Math.max(10, Math.round(Number(capacity) || 100));
  const presets = template.presetTickets || [];

  // Distribusikan kapasitas per tiket dengan menjaga total (quota × admits) <= safeCapacity.
  let remainingPeople = safeCapacity;
  const allocatedQuotas = presets.map((preset, idx) => {
    const admits = Math.max(1, Number(preset.admits || 1));
    const isLast = idx === presets.length - 1;
    const desiredPeople = isLast
      ? remainingPeople
      : Math.max(admits, Math.floor(safeCapacity * (preset.quotaWeight || 0.25)));
    const cappedPeople = Math.min(desiredPeople, Math.max(admits, remainingPeople));
    const quota = Math.max(1, Math.floor(cappedPeople / admits));
    remainingPeople = Math.max(0, remainingPeople - quota * admits);
    return quota;
  });

  // Bila total masih sedikit melebihi kapasitas karena pembulatan minimal 1, susutkan dari kuota terbesar.
  let totalPeople = presets.reduce(
    (sum, preset, idx) => sum + allocatedQuotas[idx] * Math.max(1, Number(preset.admits || 1)),
    0
  );
  let guard = 0;
  while (totalPeople > safeCapacity && guard < 100) {
    guard += 1;
    let bestIdx = -1;
    let bestQuota = 1;
    presets.forEach((_, idx) => {
      if (allocatedQuotas[idx] > bestQuota) {
        bestQuota = allocatedQuotas[idx];
        bestIdx = idx;
      }
    });
    if (bestIdx === -1) break;
    allocatedQuotas[bestIdx] -= 1;
    totalPeople -= Math.max(1, Number(presets[bestIdx].admits || 1));
  }

  // Hitung jumlah tahap per stageGroup untuk membagi jendela jual tanpa tumpang tindih.
  const groupIndices = new Map();
  presets.forEach((preset, idx) => {
    const key = String(preset.stageGroup || "").trim().toLowerCase();
    if (!key) return;
    const list = groupIndices.get(key) || [];
    list.push(idx);
    groupIndices.set(key, list);
  });

  const startMs = parseLocalDateTimeMs(saleStart);
  const endMs = parseLocalDateTimeMs(saleEnd);
  const hasValidRange = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs;

  return presets.map((preset, idx) => {
    const quota = allocatedQuotas[idx];
    const maxPerOrder = Math.max(1, Math.min(Number(preset.maxPerOrder || 4), quota));
    let resolvedStageGroup = preset.stageGroup || "";
    let resolvedStart = saleStart;
    let resolvedEnd = saleEnd;

    const groupKey = resolvedStageGroup.trim().toLowerCase();
    const members = groupKey ? groupIndices.get(groupKey) || [] : [];

    if (members.length > 1) {
      const pos = members.indexOf(idx);
      const minStepMs = 60 * 60 * 1000; // minimal 1 jam per tahap
      if (hasValidRange && endMs - startMs >= members.length * minStepMs * 2) {
        const span = endMs - startMs;
        const sliceStart =
          pos === 0
            ? startMs
            : startMs + Math.floor((span * pos) / members.length) + 60 * 1000;
        const sliceEnd =
          pos === members.length - 1
            ? endMs
            : startMs + Math.floor((span * (pos + 1)) / members.length);
        resolvedStart = formatLocalDateTime(sliceStart);
        resolvedEnd = formatLocalDateTime(sliceEnd);
      } else if (pos > 0) {
        // Jika rentang waktu acara terlalu sempit untuk dibagi, pisahkan seri agar tidak bentrok validasi.
        resolvedStageGroup = "";
      }
    }

    return {
      id: makeId(idx),
      name: preset.name,
      description: preset.description || "",
      benefits: Array.isArray(preset.benefits) ? [...preset.benefits] : [],
      includedItems: Array.isArray(preset.includedItems)
        ? preset.includedItems.map((item) => ({
            ...item,
            variants: Array.isArray(item.variants) ? [...item.variants] : [],
          }))
        : [],
      attendeeFields: Array.isArray(preset.attendeeFields)
        ? preset.attendeeFields.map((field) => ({
            ...field,
            options: Array.isArray(field.options) ? [...field.options] : [],
          }))
        : [],
      price: Math.max(0, Number(preset.price || 0)),
      quota,
      sold: 0,
      paused: false,
      admits: Math.max(1, Number(preset.admits || 1)),
      stageGroup: resolvedStageGroup,
      saleStart: resolvedStart,
      saleEnd: resolvedEnd,
      maxPerOrder,
      sortOrder: sortOffset + idx,
    };
  });
}

/* ------------------ Preset Merchandise Add-On Berbayar (Tahap 3) ------------------ */

export const CATEGORY_ADDON_PRESETS = {
  musik: [
    {
      key: "kaos-tur",
      name: "Kaos Tur Official",
      description: "Cotton combed 24s sablon plastisol edisi terbatas. Ambil di booth merch venue.",
      price: 135000,
      quota: 100,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Ukuran Kaos",
      variants: ["S", "M", "L", "XL", "XXL"],
    },
    {
      key: "totebag-konser",
      name: "Tote Bag Official",
      description: "Kanvas tebal dengan desain artwork konser.",
      price: 55000,
      quota: 150,
      maxPerOrder: 4,
      pickupMode: "VENUE",
      variantLabel: "Warna",
      variants: ["Hitam", "Krem"],
    },
    {
      key: "voucher-parkir",
      name: "Voucher Parkir Prioritas",
      description: "Akses parkir dekat pintu masuk utama untuk 1 kendaraan.",
      price: 25000,
      quota: 80,
      maxPerOrder: 2,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  kajian: [
    {
      key: "buku-kajian",
      name: "Buku Materi Kajian",
      description: "Buku cetakan resmi rangkuman materi & catatan kajian.",
      price: 45000,
      quota: 150,
      maxPerOrder: 4,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
    {
      key: "alquran-saku",
      name: "Al-Qur'an Saku Terjemah",
      description: "Al-Qur'an ukuran A6 hardcover elegan untuk dibawa kajian.",
      price: 65000,
      quota: 100,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Warna Sampul",
      variants: ["Hijau Zamrud", "Biru Navy", "Marun"],
    },
    {
      key: "paket-takjil",
      name: "Paket Konsumsi / Takjil",
      description: "Nasi box + air mineral & kurma yang dibagikan di lokasi.",
      price: 30000,
      quota: 200,
      maxPerOrder: 5,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  olahraga: [
    {
      key: "jersey-tambahan",
      name: "Jersey Lari Tambahan",
      description: "Dry-fit breathable edisi event untuk koleksi atau keluarga.",
      price: 120000,
      quota: 120,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Ukuran Jersey",
      variants: ["XS", "S", "M", "L", "XL", "XXL"],
    },
    {
      key: "topi-lari",
      name: "Topi Lari Quick-Dry",
      description: "Topi ringan anti-keringat dengan logo event.",
      price: 75000,
      quota: 100,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Warna",
      variants: ["Hitam", "Putih", "Biru"],
    },
    {
      key: "pengiriman-racepack",
      name: "Pengiriman Race Pack (Kurir)",
      description: "Kirim race pack langsung ke alamat rumah sebelum hari-H.",
      price: 25000,
      quota: 200,
      maxPerOrder: 1,
      pickupMode: "DELIVERY",
      variantLabel: "",
      variants: [],
    },
  ],
  workshop: [
    {
      key: "modul-cetak",
      name: "Buku Panduan & Modul Cetak",
      description: "Handbook cetak berwarna lengkap dengan lembar latihan.",
      price: 55000,
      quota: 80,
      maxPerOrder: 2,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
    {
      key: "rekaman-lifetime",
      name: "Akses Rekaman Kelas (Lifetime)",
      description: "Tautan rekaman HD seluruh sesi untuk ditonton ulang kapan saja.",
      price: 75000,
      quota: 300,
      maxPerOrder: 2,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  konferensi: [
    {
      key: "networking-lunch",
      name: "Upgrade Networking Lunch",
      description: "Tambahan akses makan siang bersama pembicara & peserta bisnis.",
      price: 150000,
      quota: 80,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Preferensi Menu",
      variants: ["Reguler", "Vegetarian"],
    },
    {
      key: "tumbler-konferensi",
      name: "Tumbler Stainless Eksklusif",
      description: "Tumbler vacuum insulated 500ml grafir logo konferensi.",
      price: 95000,
      quota: 100,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Warna",
      variants: ["Hitam Matte", "Silver"],
    },
  ],
  hiburan: [
    {
      key: "kaos-show",
      name: "Kaos Official Show",
      description: "Kaos eksklusif edisi tur stand-up / talkshow.",
      price: 125000,
      quota: 100,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Ukuran Kaos",
      variants: ["S", "M", "L", "XL", "XXL"],
    },
    {
      key: "buku-pembicara",
      name: "Buku Pembicara (Signed)",
      description: "Buku karya pembicara dengan tanda tangan khusus acara.",
      price: 95000,
      quota: 60,
      maxPerOrder: 2,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  seni: [
    {
      key: "katalog-pameran",
      name: "Katalog Cetak Pameran",
      description: "Buku katalog kuratorial lengkap foto karya & profil seniman.",
      price: 85000,
      quota: 100,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
    {
      key: "art-print",
      name: "Art Print Poster A3",
      description: "Cetakan art paper 260gsm edisi khusus pameran.",
      price: 45000,
      quota: 120,
      maxPerOrder: 4,
      pickupMode: "VENUE",
      variantLabel: "Desain",
      variants: ["Edisi A", "Edisi B"],
    },
  ],
  festival: [
    {
      key: "voucher-kuliner-50k",
      name: "Voucher Jajan Kuliner Rp 50.000",
      description: "Voucher belanja berlaku di seluruh tenant kuliner festival.",
      price: 45000,
      quota: 300,
      maxPerOrder: 5,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
    {
      key: "totebag-festival",
      name: "Tote Bag Festival",
      description: "Tas belanja lipat praktis untuk membawa belanjaan tenant.",
      price: 40000,
      quota: 150,
      maxPerOrder: 4,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  relawan: [
    {
      key: "rompi-relawan-extra",
      name: "Rompi / Kaos Relawan Tambahan",
      description: "Atribut lapangan tambahan berbahan cepat kering.",
      price: 85000,
      quota: 100,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Ukuran",
      variants: ["S", "M", "L", "XL", "XXL"],
    },
    {
      key: "topi-lapangan",
      name: "Topi Rimba / Lapangan",
      description: "Pelindung panas untuk aktivitas sosial luar ruangan.",
      price: 55000,
      quota: 80,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  kampus: [
    {
      key: "kaos-reuni-extra",
      name: "Kaos Reuni / Pensi Tambahan",
      description: "Kaos edisi angkatan / pensi untuk keluarga atau kenang-kenangan.",
      price: 95000,
      quota: 120,
      maxPerOrder: 4,
      pickupMode: "VENUE",
      variantLabel: "Ukuran Kaos",
      variants: ["S", "M", "L", "XL", "XXL"],
    },
    {
      key: "lanyard-alumni",
      name: "Lanyard & Pin Angkatan",
      description: "Set lanyard printing + pin logam edisi reuni.",
      price: 35000,
      quota: 150,
      maxPerOrder: 4,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  kompetisi: [
    {
      key: "kaos-suporter",
      name: "Kaos Suporter Resmi",
      description: "Kaos resmi pendukung turnamen.",
      price: 95000,
      quota: 100,
      maxPerOrder: 4,
      pickupMode: "VENUE",
      variantLabel: "Ukuran Kaos",
      variants: ["S", "M", "L", "XL", "XXL"],
    },
    {
      key: "paket-konsumsi-atlet",
      name: "Paket Konsumsi & Isotonik",
      description: "Makan siang + 2 botol minuman isotonik selama pertandingan.",
      price: 40000,
      quota: 150,
      maxPerOrder: 5,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  keluarga: [
    {
      key: "activity-kit-extra",
      name: "Activity Kit Anak Tambahan",
      description: "Paket mewarnai, stiker edukatif, dan alat prakarya anak.",
      price: 45000,
      quota: 100,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
    {
      key: "paket-makan-ortu",
      name: "Paket Makan Pendamping Dewasa",
      description: "Makan siang & minuman untuk orang tua/pendamping.",
      price: 40000,
      quota: 120,
      maxPerOrder: 4,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
  ],
  wisata: [
    {
      key: "sewa-tenda",
      name: "Sewa Sleeping Bag & Matras",
      description: "Perlengkapan istirahat bersih siap pakai di basecamp.",
      price: 60000,
      quota: 50,
      maxPerOrder: 2,
      pickupMode: "VENUE",
      variantLabel: "",
      variants: [],
    },
    {
      key: "kaos-trip",
      name: "Kaos Trip & Buff",
      description: "Kaos dry-fit + buff multifungsi edisi perjalanan.",
      price: 110000,
      quota: 80,
      maxPerOrder: 3,
      pickupMode: "VENUE",
      variantLabel: "Ukuran Kaos",
      variants: ["S", "M", "L", "XL", "XXL"],
    },
  ],
};

export function getSuggestedAddOnsForCategory(categoryId) {
  return CATEGORY_ADDON_PRESETS[categoryId] || CATEGORY_ADDON_PRESETS.musik;
}

export function buildAddonFromPreset(
  preset,
  id = `addon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
) {
  return {
    id,
    name: preset?.name || "Merchandise Baru",
    description: preset?.description || "",
    price: Math.max(0, Math.round(Number(preset?.price || 0))),
    quota: Math.max(1, Math.round(Number(preset?.quota || 50))),
    sold: 0,
    maxPerOrder: Math.max(1, Math.round(Number(preset?.maxPerOrder || 3))),
    active: true,
    pickupMode: preset?.pickupMode === "DELIVERY" ? "DELIVERY" : "VENUE",
    variantLabel: preset?.variantLabel || "",
    variants: Array.isArray(preset?.variants) ? [...preset.variants] : [],
  };
}
