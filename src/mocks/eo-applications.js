// Data tiruan (mock) untuk antrean Pengajuan EO di Dashboard Super Admin (5 data).
// Seluruh tanggal dihitung relatif terhadap hari ini agar skenario keterlambatan (> 2 hari kerja)
// tetap dapat diuji kapan saja.

function daysAgoIso(daysAgo, hours = 10, minutes = 15) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function daysAgoDateLabel(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export const MOCK_EO_APPLICATIONS = [
  {
    id: "app-101",
    organizationName: "Harmoni Muda Indonesia",
    jenis: "KOMUNITAS",
    category: "Sosial & Keagamaan",
    city: "Surabaya",
    picName: "Rizky Ramadhan",
    email: "rizky@harmonimuda.org",
    phone: "0812-7744-8899",
    submittedAtIso: daysAgoIso(2, 9, 15),
    uploadedDocsCount: 2,
    requiredDocsCount: 3,
    status: "MENUNGGU_TINJAUAN",
    reviewedBy: null,
    activeLock: null,
    duplicateWarning: null,
    adminNote: null,
  },
  {
    id: "app-102",
    organizationName: "Svara Live Production",
    jenis: "PERUSAHAAN",
    category: "Festival Musik",
    city: "Jakarta Selatan",
    picName: "Dina Kartika",
    email: "partnership@svaralive.co.id",
    phone: "0811-6655-4433",
    submittedAtIso: daysAgoIso(3, 14, 40),
    uploadedDocsCount: 3,
    requiredDocsCount: 3,
    status: "MENUNGGU_TINJAUAN",
    reviewedBy: null,
    activeLock: null,
    duplicateWarning:
      "Kemiripan domain & nomor rekening dengan penyelenggara aktif 'SoundWave Project'.",
    adminNote: null,
  },
  {
    id: "app-103",
    organizationName: "Ruang Karya Jogja",
    jenis: "PERORANGAN",
    category: "Workshop & Seni",
    city: "Yogyakarta",
    picName: "Galih Pratama",
    email: "galih@ruangkarya.id",
    phone: "0857-3322-1199",
    submittedAtIso: daysAgoIso(4, 11, 20),
    uploadedDocsCount: 2,
    requiredDocsCount: 3,
    status: "MENUNGGU_EO",
    reviewedBy: "superadmin",
    activeLock: null,
    duplicateWarning: null,
    adminNote: {
      text: "Mohon lengkapi tautan portofolio acara yang pernah diselenggarakan.",
      author: "superadmin",
      date: daysAgoDateLabel(2),
    },
  },
  {
    id: "app-104",
    organizationName: "Nusantara Culinary Expo",
    jenis: "PERUSAHAAN",
    category: "Kuliner & Lifestyle",
    city: "Surabaya",
    picName: "Larasati Dewi",
    email: "event@nusantaraculinary.co.id",
    phone: "0811-3100-7788",
    submittedAtIso: daysAgoIso(6, 11, 10),
    uploadedDocsCount: 2,
    requiredDocsCount: 3,
    status: "MENUNGGU_TINJAUAN",
    reviewedBy: null,
    activeLock: {
      adminName: "Rina",
      sinceLabel: "8 menit lalu",
    },
    duplicateWarning: null,
    adminNote: {
      text: "NPWP perusahaan sedang dalam proses pembaruan alamat kantor cabang.",
      author: "Rina",
      date: daysAgoDateLabel(3),
    },
  },
  {
    id: "app-105",
    organizationName: "Gema Akustik Timur",
    jenis: "PERUSAHAAN",
    category: "Festival Musik",
    city: "Makassar",
    picName: "Andi Kurniawan",
    email: "halo@gemaakustik.co.id",
    phone: "0811-4455-9988",
    submittedAtIso: daysAgoIso(8, 10, 0),
    uploadedDocsCount: 3,
    requiredDocsCount: 3,
    status: "DISETUJUI",
    reviewedBy: "Arif Budiman",
    activeLock: null,
    duplicateWarning: null,
    adminNote: {
      text: "Seluruh berkas NIB, Akta PT, dan rekening BCA terverifikasi sesuai.",
      author: "Arif Budiman",
      date: daysAgoDateLabel(6),
    },
  },
];
