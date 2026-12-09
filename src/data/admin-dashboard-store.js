"use client";

import { useEffect, useState } from "react";
import { MOCK_EO_APPLICATIONS } from "@/mocks/eo-applications";

const EO_APPS_OVERRIDES_KEY = "lmi_eo_applications_overrides_v1";

function readEoAppOverridesSafe() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(EO_APPS_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

const STORAGE_KEY = "lmi_super_admin_store_v1";
const UPDATE_EVENT = "lmi:admin-store-updated";

export const INITIAL_ADMIN_DATA = {
  eoApplications: [
    {
      id: "app-1",
      organizerId: "eo-app-1",
      name: "Harmoni Muda Indonesia",
      jenis: "KOMUNITAS",
      category: "Sosial & Keagamaan",
      city: "Surabaya",
      picName: "Rizky Ramadhan",
      email: "rizky@harmonimuda.org",
      phone: "0812-7744-8899",
      portfolio: "",
      description:
        "Komunitas pemuda yang rutin menyelenggarakan kajian akbar, konser amal, dan penggalangan infaq pendidikan di Jawa Timur.",
      submittedAt: "03 Des 2026, 09:15",
      status: "MENUNGGU",
      reviewNote: "",
      documents: [
        {
          id: "doc-app1-1",
          label: "KTP Ketua / Penanggung Jawab (PIC)",
          file: "ktp-rizky-ramadhan.pdf",
          sizeLabel: "420.5 KB",
          status: "MENUNGGU_VERIFIKASI",
        },
        {
          id: "doc-app1-2",
          label: "SK Komunitas / Surat Keterangan Organisasi",
          file: "sk-harmoni-muda-2026.pdf",
          sizeLabel: "1.12 MB",
          status: "MENUNGGU_VERIFIKASI",
        },
      ],
      rekening: {
        namaBank: "Bank Syariah Indonesia (BSI)",
        nomorRekeningMasked: "•••• 5519",
        namaPemilik: "Komunitas Harmoni Muda Indonesia",
        status: "MENUNGGU_VERIFIKASI",
      },
    },
    {
      id: "app-2",
      organizerId: "eo-app-2",
      name: "Svara Live Production",
      jenis: "PERUSAHAAN",
      category: "Festival Musik",
      city: "Jakarta Selatan",
      picName: "Dina Kartika",
      email: "partnership@svaralive.co.id",
      phone: "0811-6655-4433",
      portfolio: "https://svaralive.co.id",
      description:
        "Promotor pertunjukan musik indie dan konser akustik skala 1.000–5.000 penonton di Jabodetabek.",
      submittedAt: "02 Des 2026, 16:40",
      status: "MENUNGGU",
      reviewNote: "",
      documents: [
        {
          id: "doc-app2-1",
          label: "KTP Direktur / Penanggung Jawab (PIC)",
          file: "ktp-dina-kartika.jpg",
          sizeLabel: "680.0 KB",
          status: "MENUNGGU_VERIFIKASI",
        },
        {
          id: "doc-app2-2",
          label: "NIB / SIUP Izin Usaha",
          file: "nib-svara-live.pdf",
          sizeLabel: "945.2 KB",
          status: "MENUNGGU_VERIFIKASI",
        },
        {
          id: "doc-app2-3",
          label: "Akta Pendirian & NPWP Perusahaan",
          file: "akta-npwp-svara.pdf",
          sizeLabel: "2.34 MB",
          status: "MENUNGGU_VERIFIKASI",
        },
      ],
      rekening: {
        namaBank: "Bank BCA",
        nomorRekeningMasked: "•••• 8820",
        namaPemilik: "PT Svara Live Kreasi",
        status: "MENUNGGU_VERIFIKASI",
      },
    },
    {
      id: "app-3",
      organizerId: "eo-app-3",
      name: "Ruang Karya Jogja",
      jenis: "PERORANGAN",
      category: "Workshop & Seni",
      city: "Yogyakarta",
      picName: "Galih Pratama",
      email: "galih@ruangkarya.id",
      phone: "0857-3322-1199",
      portfolio: "",
      description:
        "Kelas akhir pekan untuk kerajinan tangan, ilustrasi, dan fotografi analog bagi kreator pemula.",
      submittedAt: "01 Des 2026, 11:20",
      status: "REVISI",
      reviewNote: "Mohon lengkapi tautan portofolio acara yang pernah diselenggarakan.",
      documents: [
        {
          id: "doc-app3-1",
          label: "KTP Penanggung Jawab (PIC)",
          file: "ktp-galih-pratama.png",
          sizeLabel: "512.0 KB",
          status: "MENUNGGU_VERIFIKASI",
        },
        {
          id: "doc-app3-2",
          label: "Surat Pernyataan / Izin Penyelenggara",
          file: "surat-pernyataan-galih.pdf",
          sizeLabel: "310.4 KB",
          status: "MENUNGGU_VERIFIKASI",
        },
      ],
      rekening: {
        namaBank: "Bank Mandiri",
        nomorRekeningMasked: "•••• 3091",
        namaPemilik: "Galih Pratama",
        status: "MENUNGGU_VERIFIKASI",
      },
    },
  ],

  organizers: [
    {
      id: "eo-1",
      name: "Kolektif Nada Nusantara",
      slug: "kolektif-nada-nusantara",
      picName: "Budi Santoso",
      phone: "0812-9876-5432",
      email: "kontak@nadanusantara.id",
      jenis: "KOMUNITAS",
      category: "Festival Musik",
      city: "Jakarta Selatan",
      status: "AKTIF",
      statusVerifikasi: "MENUNGGU",
      submittedAt: "23 Nov 2026, 14:20",
      eventsCount: 2,
      totalRevenue: 124500000,
      namaPengajuan: null,
      documents: [
        { id: "doc-1a", label: "KTP Penanggung Jawab", status: "MENUNGGU_VERIFIKASI", file: "ktp-budi-santoso.pdf" },
        { id: "doc-1b", label: "NPWP Organisasi", status: "MENUNGGU_VERIFIKASI", file: "npwp-kolektif-nada.pdf" },
      ],
      rekening: {
        namaBank: "Bank BCA",
        nomorRekeningMasked: "•••• 4821",
        namaPemilik: "Budi Santoso",
        status: "BELUM_DIVERIFIKASI",
      },
    },
    {
      id: "eo-2",
      name: "Bandung Creative Class",
      slug: "bandung-creative-class",
      picName: "Aulia Rahma",
      phone: "0857-1122-3344",
      email: "hello@creativebandung.org",
      jenis: "PERUSAHAAN",
      category: "Workshop & Seni",
      city: "Bandung",
      status: "AKTIF",
      statusVerifikasi: "MENUNGGU",
      submittedAt: "23 Nov 2026, 11:05",
      eventsCount: 1,
      totalRevenue: 42000000,
      namaPengajuan: null,
      documents: [
        { id: "doc-2a", label: "SIUP / NIB Perusahaan", status: "MENUNGGU_VERIFIKASI", file: "nib-bcc.pdf" },
        { id: "doc-2b", label: "Akta Pendirian", status: "MENUNGGU_VERIFIKASI", file: "akta-bcc.pdf" },
      ],
      rekening: {
        namaBank: "Bank Mandiri",
        nomorRekeningMasked: "•••• 9034",
        namaPemilik: "PT Bandung Kreasi Nusantara",
        status: "BELUM_DIVERIFIKASI",
      },
    },
    {
      id: "eo-3",
      name: "Java Sound & Lights",
      slug: "java-sound-lights",
      picName: "Rian Hidayat",
      phone: "0813-8899-0011",
      email: "info@javasound.co.id",
      jenis: "PERORANGAN",
      category: "Konser Outdoor",
      city: "Surabaya",
      status: "AKTIF",
      statusVerifikasi: "MENUNGGU",
      submittedAt: "22 Nov 2026, 19:45",
      eventsCount: 0,
      totalRevenue: 0,
      namaPengajuan: null,
      documents: [
        { id: "doc-3a", label: "KTP Penanggung Jawab", status: "MENUNGGU_VERIFIKASI", file: "ktp-rian.pdf" },
      ],
      rekening: {
        namaBank: "Bank BRI",
        nomorRekeningMasked: "•••• 1172",
        namaPemilik: "Rian Hidayat",
        status: "BELUM_DIVERIFIKASI",
      },
    },
    {
      id: "eo-4",
      name: "SoundWave Project",
      slug: "soundwave-project",
      picName: "Nadia Kusuma",
      phone: "0811-2233-7788",
      email: "ops@soundwave.id",
      jenis: "PERUSAHAAN",
      category: "Konser & Festival",
      city: "Jakarta Pusat",
      status: "AKTIF",
      statusVerifikasi: "TERVERIFIKASI",
      submittedAt: "10 Okt 2026, 09:30",
      eventsCount: 6,
      totalRevenue: 486900000,
      namaPengajuan: "SoundWave Live Indonesia",
      documents: [
        { id: "doc-4a", label: "NIB & Akta PT", status: "TERVERIFIKASI", file: "nib-soundwave.pdf" },
        { id: "doc-4b", label: "NPWP Perusahaan", status: "TERVERIFIKASI", file: "npwp-soundwave.pdf" },
      ],
      rekening: {
        namaBank: "Bank BCA",
        nomorRekeningMasked: "•••• 7710",
        namaPemilik: "PT SoundWave Kreasi",
        status: "TERVERIFIKASI",
      },
      rekeningHistory: [
        {
          id: "rh-1",
          actor: "Nadia Kusuma",
          namaBank: "Bank BCA",
          last4: "7710",
          catatan: "Pendaftaran rekening pencairan awal",
          createdAt: "10 Okt 2026, 10:00",
        },
      ],
    },
    {
      id: "eo-5",
      name: "Kiara Park Collective",
      slug: "kiara-park-collective",
      picName: "Hendra Wijaya",
      phone: "0818-5544-2211",
      email: "team@kiarapark.id",
      jenis: "KOMUNITAS",
      category: "Kuliner & Lifestyle",
      city: "Bandung",
      status: "AKTIF",
      statusVerifikasi: "TERVERIFIKASI",
      submittedAt: "02 Sep 2026, 15:10",
      eventsCount: 4,
      totalRevenue: 215400000,
      namaPengajuan: null,
      documents: [
        { id: "doc-5a", label: "KTP Penanggung Jawab", status: "TERVERIFIKASI", file: "ktp-hendra.pdf" },
      ],
      rekening: {
        namaBank: "Bank BNI",
        nomorRekeningMasked: "•••• 3349",
        namaPemilik: "Hendra Wijaya",
        status: "MENUNGGU_VERIFIKASI",
      },
    },
    {
      id: "eo-6",
      name: "Lentera Kajian Muda",
      slug: "lentera-kajian-muda",
      picName: "Fauzan Hakim",
      phone: "0852-9911-6644",
      email: "admin@lenterakajian.org",
      jenis: "KOMUNITAS",
      category: "Sosial & Keagamaan",
      city: "Surabaya",
      status: "AKTIF",
      statusVerifikasi: "TERVERIFIKASI",
      submittedAt: "19 Agu 2026, 08:15",
      eventsCount: 5,
      totalRevenue: 98200000,
      namaPengajuan: null,
      documents: [
        { id: "doc-6a", label: "SK Komunitas & KTP", status: "TERVERIFIKASI", file: "sk-lentera.pdf" },
      ],
      rekening: {
        namaBank: "Bank Syariah Indonesia (BSI)",
        nomorRekeningMasked: "•••• 6602",
        namaPemilik: "Yayasan Lentera Muda",
        status: "TERVERIFIKASI",
      },
    },
  ],

  events: [
    {
      id: "evt-1",
      title: "Jakarta Indie Music Vibes 2026",
      slug: "jakarta-indie-music-vibes-2026",
      organizerName: "SoundWave Project",
      category: "Musik",
      city: "Jakarta Selatan",
      format: "OFFLINE",
      date: "14 Des 2026",
      status: "PUBLISHED",
      featured: true,
      sold: 1786,
      capacity: 1800,
      revenue: 330410000,
      infaqCollected: 12450000,
    },
    {
      id: "evt-2",
      title: "Bandung Street Food & Chill Carnival",
      slug: "bandung-street-food-chill-carnival",
      organizerName: "Kiara Park Collective",
      category: "Kuliner",
      city: "Bandung",
      format: "OFFLINE",
      date: "20 Des 2026",
      status: "PUBLISHED",
      featured: true,
      sold: 3120,
      capacity: 3200,
      revenue: 140400000,
      infaqCollected: 9850000,
    },
    {
      id: "evt-3",
      title: "Jogja Art & Independent Film Weekend",
      slug: "jogja-art-independent-film-weekend",
      organizerName: "Bandung Creative Class",
      category: "Seni & Budaya",
      city: "Yogyakarta",
      format: "OFFLINE",
      date: "27 Des 2026",
      status: "PENDING_REVIEW",
      featured: false,
      sold: 0,
      capacity: 650,
      revenue: 0,
      infaqCollected: 0,
    },
    {
      id: "evt-4",
      title: "Surabaya Young Creators & Tech Talk",
      slug: "surabaya-young-creators-tech-talk",
      organizerName: "Kolektif Nada Nusantara",
      category: "Teknologi",
      city: "Surabaya",
      format: "HYBRID",
      date: "09 Jan 2027",
      status: "PENDING_REVIEW",
      featured: false,
      sold: 0,
      capacity: 400,
      revenue: 0,
      infaqCollected: 0,
    },
    {
      id: "evt-5",
      title: "Festival Kebaikan & Santunan Yatim Nusantara",
      slug: "festival-kebaikan-santunan-yatim",
      organizerName: "Lentera Kajian Muda",
      category: "Sosial",
      city: "Surabaya",
      format: "OFFLINE",
      date: "18 Des 2026",
      status: "PUBLISHED",
      featured: true,
      sold: 540,
      capacity: 600,
      revenue: 54000000,
      infaqCollected: 18600000,
    },
    {
      id: "evt-6",
      title: "Hands-on Ceramic & Pottery Class",
      slug: "hands-on-ceramic-pottery-class",
      organizerName: "Bandung Creative Class",
      category: "Workshop",
      city: "Bandung",
      format: "OFFLINE",
      date: "05 Nov 2026",
      status: "ENDED",
      featured: false,
      sold: 120,
      capacity: 120,
      revenue: 30000000,
      infaqCollected: 1450000,
    },
  ],

  transactions: [
    {
      id: "TRX-94812",
      buyer: "Ananda Putri",
      email: "ananda.putri@gmail.com",
      event: "Jakarta Indie Music Vibes 2026",
      organizer: "SoundWave Project",
      ticketsCount: 2,
      subtotal: 350000,
      platformFee: 10000,
      infaq: 10000,
      total: 370000,
      paymentMethod: "QRIS",
      status: "DIBAYAR",
      time: "5 menit lalu",
      date: "02 Des 2026",
    },
    {
      id: "TRX-94811",
      buyer: "Dimas Suryo",
      email: "dimas.suryo@yahoo.com",
      event: "Festival Kebaikan & Santunan Yatim Nusantara",
      organizer: "Lentera Kajian Muda",
      ticketsCount: 1,
      subtotal: 100000,
      platformFee: 5000,
      infaq: 50000,
      total: 155000,
      paymentMethod: "VA",
      status: "DIBAYAR",
      time: "18 menit lalu",
      date: "02 Des 2026",
    },
    {
      id: "TRX-94810",
      buyer: "Clara Angelina",
      email: "clara.ang@gmail.com",
      event: "Bandung Street Food & Chill Carnival",
      organizer: "Kiara Park Collective",
      ticketsCount: 4,
      subtotal: 160000,
      platformFee: 10000,
      infaq: 10000,
      total: 180000,
      paymentMethod: "EWALLET",
      status: "MENUNGGU",
      time: "32 menit lalu",
      date: "02 Des 2026",
    },
    {
      id: "TRX-94809",
      buyer: "Reza Firmansyah",
      email: "reza.firman@gmail.com",
      event: "Jakarta Indie Music Vibes 2026",
      organizer: "SoundWave Project",
      ticketsCount: 1,
      subtotal: 175000,
      platformFee: 5000,
      infaq: 15000,
      total: 195000,
      paymentMethod: "VA",
      status: "DIBAYAR",
      time: "1 jam lalu",
      date: "02 Des 2026",
    },
    {
      id: "TRX-94808",
      buyer: "Fajar Nugraha",
      email: "fajar.nug@gmail.com",
      event: "Bandung Street Food & Chill Carnival",
      organizer: "Kiara Park Collective",
      ticketsCount: 2,
      subtotal: 80000,
      platformFee: 5000,
      infaq: 0,
      total: 85000,
      paymentMethod: "QRIS",
      status: "DIBATALKAN",
      time: "2 jam lalu",
      date: "02 Des 2026",
    },
    {
      id: "TRX-94807",
      buyer: "Siti Rahmawati",
      email: "siti.rahma@gmail.com",
      event: "Festival Kebaikan & Santunan Yatim Nusantara",
      organizer: "Lentera Kajian Muda",
      ticketsCount: 3,
      subtotal: 300000,
      platformFee: 15000,
      infaq: 25000,
      total: 340000,
      paymentMethod: "QRIS",
      status: "DIBAYAR",
      time: "3 jam lalu",
      date: "02 Des 2026",
    },
  ],

  refunds: [
    {
      id: "RFD-301",
      orderId: "TRX-94790",
      buyer: "Bagas Pratama",
      email: "bagas.p@gmail.com",
      event: "Jakarta Indie Music Vibes 2026",
      amount: 185000,
      reason: "Berhalangan hadir karena jadwal dinas luar kota mendadak.",
      status: "DIAJUKAN",
      submittedAt: "02 Des 2026, 10:15",
    },
    {
      id: "RFD-300",
      orderId: "TRX-94764",
      buyer: "Nabila Azzahra",
      email: "nabila.az@gmail.com",
      event: "Bandung Street Food & Chill Carnival",
      amount: 90000,
      reason: "Salah memilih tanggal sesi acara, ingin pesan ulang untuk sesi Minggu.",
      status: "DIAJUKAN",
      submittedAt: "01 Des 2026, 16:40",
    },
    {
      id: "RFD-299",
      orderId: "TRX-94612",
      buyer: "Ilham Maulana",
      email: "ilham.m@gmail.com",
      event: "Hands-on Ceramic & Pottery Class",
      amount: 250000,
      reason: "Pembayaran ganda karena gangguan jaringan saat checkout.",
      status: "DISETUJUI",
      submittedAt: "29 Nov 2026, 11:05",
    },
  ],

  payouts: [
    {
      id: "WD-204",
      organizerId: "eo-4",
      organizerName: "SoundWave Project",
      bankName: "Bank BCA",
      accountMasked: "•••• 7710",
      accountHolder: "PT SoundWave Kreasi",
      amount: 75000000,
      status: "MENUNGGU",
      requestedAt: "02 Des 2026, 09:12",
      note: "Pencairan tahap 1 penjualan tiket Early Bird & Presale",
    },
    {
      id: "WD-203",
      organizerId: "eo-6",
      organizerName: "Lentera Kajian Muda",
      bankName: "Bank Syariah Indonesia (BSI)",
      accountMasked: "•••• 6602",
      accountHolder: "Yayasan Lentera Muda",
      amount: 22500000,
      status: "MENUNGGU",
      requestedAt: "01 Des 2026, 17:30",
      note: "Operasional venue dan logistik santunan",
    },
    {
      id: "WD-202",
      organizerId: "eo-5",
      organizerName: "Kiara Park Collective",
      bankName: "Bank BNI",
      accountMasked: "•••• 3349",
      accountHolder: "Hendra Wijaya",
      amount: 45000000,
      status: "DICAIRKAN",
      requestedAt: "28 Nov 2026, 14:00",
      note: "Settlement mingguan tenant & tiket masuk",
    },
    {
      id: "WD-201",
      organizerId: "eo-2",
      organizerName: "Bandung Creative Class",
      bankName: "Bank Mandiri",
      accountMasked: "•••• 9034",
      accountHolder: "PT Bandung Kreasi Nusantara",
      amount: 18500000,
      status: "DISETUJUI",
      requestedAt: "27 Nov 2026, 11:20",
      note: "Menunggu batch transfer bank",
    },
  ],

  users: [
    {
      id: "usr-1",
      name: "Ananda Putri",
      email: "ananda.putri@gmail.com",
      phone: "0812-3456-7890",
      city: "Jakarta Selatan",
      role: "PEMBELI",
      status: "AKTIF",
      ordersCount: 5,
      joinedAt: "14 Agu 2026",
    },
    {
      id: "usr-2",
      name: "Nadia Kusuma",
      email: "ops@soundwave.id",
      phone: "0811-2233-7788",
      city: "Jakarta Pusat",
      role: "ADMIN_EVENT",
      status: "AKTIF",
      ordersCount: 1,
      joinedAt: "10 Okt 2026",
    },
    {
      id: "usr-3",
      name: "Hendra Wijaya",
      email: "team@kiarapark.id",
      phone: "0818-5544-2211",
      city: "Bandung",
      role: "ADMIN_EVENT",
      status: "AKTIF",
      ordersCount: 2,
      joinedAt: "02 Sep 2026",
    },
    {
      id: "usr-4",
      name: "Dimas Suryo",
      email: "dimas.suryo@yahoo.com",
      phone: "0856-8899-1122",
      city: "Surabaya",
      role: "PEMBELI",
      status: "AKTIF",
      ordersCount: 3,
      joinedAt: "21 Okt 2026",
    },
    {
      id: "usr-5",
      name: "Raka Pradana",
      email: "raka.pradana99@gmail.com",
      phone: "0813-0001-4455",
      city: "Depok",
      role: "PEMBELI",
      status: "DIBLOKIR",
      ordersCount: 0,
      joinedAt: "03 Nov 2026",
    },
    {
      id: "usr-6",
      name: "Super Administrator",
      email: "admin@lmi.id",
      phone: "0811-9000-1000",
      city: "Surabaya",
      division: "Manajemen Platform",
      role: "SUPER_ADMIN",
      status: "AKTIF",
      ordersCount: 0,
      joinedAt: "01 Jan 2026",
    },
    {
      id: "usr-7",
      name: "Siti Rahmawati",
      email: "keuangan@lmi.id",
      phone: "0811-9000-1002",
      city: "Surabaya",
      division: "Keuangan & Penyaluran",
      role: "ADMIN_KEUANGAN",
      status: "AKTIF",
      ordersCount: 0,
      joinedAt: "15 Feb 2026",
    },
    {
      id: "usr-8",
      name: "Fajar Nugroho",
      email: "operasional@lmi.id",
      phone: "0811-9000-1003",
      city: "Jakarta Pusat",
      division: "Kurasi Event & Mitra EO",
      role: "ADMIN_OPERASIONAL",
      status: "AKTIF",
      ordersCount: 0,
      joinedAt: "04 Mar 2026",
    },
  ],

  settings: {
    platformFeeType: "PERSEN",
    platformFeeValue: 3.5,
    platformFeeActive: true,
    infaqEnabled: true,
    infaqProgramName: "Program Pendidikan & Kemanusiaan LMI",
    infaqPresets: [5000, 10000, 15000],
    autoApproveVerifiedEo: false,
    maintenanceMode: false,
    supportWhatsapp: "0811-3000-4500",
    supportEmail: "bantuan@lmievent.id",
  },

  auditLogs: [
    {
      id: "log-1",
      actor: "Super Administrator",
      action: "CAIRKAN_DANA",
      entity: "PenarikanDana",
      target: "WD-202 (Kiara Park Collective)",
      detail: "Pencairan Rp 45.000.000 ke Bank BNI •••• 3349 berhasil.",
      createdAt: "02 Des 2026, 20:15",
    },
    {
      id: "log-2",
      actor: "SoundWave Project",
      action: "TAMBAH_KUOTA",
      entity: "KategoriTiket",
      target: "Jakarta Indie Music Vibes 2026",
      detail: "Menambah 50 kuota untuk kategori VIP.",
      createdAt: "02 Des 2026, 19:40",
    },
    {
      id: "log-3",
      actor: "Kolektif Nada Nusantara",
      action: "AJUKAN_VERIFIKASI",
      entity: "Penyelenggara",
      target: "Kolektif Nada Nusantara",
      detail: "Mengunggah dokumen KTP Penanggung Jawab dan NPWP Organisasi.",
      createdAt: "02 Des 2026, 18:05",
    },
    {
      id: "log-4",
      actor: "Super Administrator",
      action: "SETUJUI_REFUND",
      entity: "PengajuanRefund",
      target: "RFD-299 (Ilham Maulana)",
      detail: "Refund Rp 250.000 disetujui karena pembayaran ganda.",
      createdAt: "29 Nov 2026, 13:20",
    },
  ],
};

function cloneInitial() {
  return JSON.parse(JSON.stringify(INITIAL_ADMIN_DATA));
}

export function readAdminStore() {
  if (typeof window === "undefined") return cloneInitial();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneInitial();
    const parsed = JSON.parse(raw);
    const merged = { ...cloneInitial(), ...parsed };
    // Pastikan contoh staf internal (Admin Keuangan & Operasional) tetap tersedia
    // pada browser yang sudah menyimpan cache lama sebelum pembaruan RBAC.
    if (Array.isArray(merged.users)) {
      const hasFinance = merged.users.some((u) => u.role === "ADMIN_KEUANGAN");
      if (!hasFinance) {
        const existingIds = new Set(merged.users.map((u) => u.id));
        const missingSeeds = INITIAL_ADMIN_DATA.users.filter(
          (u) =>
            (u.role === "ADMIN_KEUANGAN" || u.role === "ADMIN_OPERASIONAL") &&
            !existingIds.has(u.id)
        );
        if (missingSeeds.length > 0) {
          merged.users = [...merged.users, ...missingSeeds];
        }
      }
    }
    return merged;
  } catch {
    return cloneInitial();
  }
}

export function writeAdminStore(nextData) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextData));
    window.dispatchEvent(new Event(UPDATE_EVENT));
  } catch {
    // Jika kuota localStorage penuh karena lampiran data URL besar, simpan ulang
    // tanpa inline `fileUrl` pada berkas lama agar pengajuan baru tetap tersimpan.
    try {
      const stripped = {
        ...nextData,
        eoApplications: (nextData.eoApplications || []).map((app, idx) =>
          idx === 0
            ? app
            : {
                ...app,
                documents: (app.documents || []).map((doc) => ({
                  ...doc,
                  fileUrl: "",
                })),
              }
        ),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped));
      window.dispatchEvent(new Event(UPDATE_EVENT));
    } catch {
      // Abaikan jika penyimpanan benar-benar penuh.
    }
  }
}

export function updateAdminStore(updater) {
  const current = readAdminStore();
  const next = updater(current);
  writeAdminStore(next);
  return next;
}

export function resetAdminStore() {
  const fresh = cloneInitial();
  writeAdminStore(fresh);
  return fresh;
}

export function submitEoApplication(payload) {
  const now = new Date();
  const submittedAt = now.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const stamp = Date.now();
  const appId = `APP-${String(stamp).slice(-5)}`;
  const organizerId = `eo-${stamp}`;

  const rawDocs = Array.isArray(payload.documents) ? payload.documents : [];
  const normalizedDocs = rawDocs.map((doc, idx) => ({
    id: doc.id || `doc-${stamp}-${idx + 1}`,
    slotId: doc.slotId || `doc-${idx + 1}`,
    label: String(doc.label || "Dokumen Pendukung"),
    file: String(doc.file || "-"),
    sizeBytes: Number(doc.sizeBytes || 0),
    sizeLabel: doc.sizeLabel ? String(doc.sizeLabel) : "",
    mimeType: doc.mimeType ? String(doc.mimeType) : "",
    fileUrl: doc.fileUrl ? String(doc.fileUrl) : "",
    status: "MENUNGGU_VERIFIKASI",
  }));

  const rawBank = payload.rekening || {};
  const digits = String(rawBank.nomorRekening || "").replace(/\D/g, "");
  const maskedBank =
    rawBank.nomorRekeningMasked ||
    (digits.length > 4 ? `•••• ${digits.slice(-4)}` : digits || "-");

  const normalizedBank = {
    namaBank: String(rawBank.namaBank || "-").trim() || "-",
    nomorRekening: digits,
    nomorRekeningMasked: maskedBank,
    namaPemilik:
      String(rawBank.namaPemilik || payload.picName || "-").trim() || "-",
    status: digits ? "MENUNGGU_VERIFIKASI" : "BELUM_DIVERIFIKASI",
  };

  const cleanName = String(payload.name || "").trim();
  const cleanEmail = String(payload.email || "").trim().toLowerCase();

  const application = {
    id: appId,
    organizerId,
    name: cleanName,
    jenis: payload.jenis || "KOMUNITAS",
    category: payload.category || "Lainnya",
    city: String(payload.city || "").trim(),
    picName: String(payload.picName || "").trim(),
    email: cleanEmail,
    phone: String(payload.phone || "").trim(),
    portfolio: String(payload.portfolio || "").trim(),
    description: String(payload.description || "").trim(),
    documents: normalizedDocs,
    rekening: normalizedBank,
    submittedAt,
    submittedAtIso: now.toISOString(),
    status: "MENUNGGU_TINJAUAN",
    reviewNote: "",
  };

  updateAdminStore((prev) => ({
    ...prev,
    eoApplications: [
      application,
      ...(prev.eoApplications || []).filter(
        (item) => item.email.toLowerCase() !== cleanEmail
      ),
    ],
    auditLogs: appendAuditLog(prev, {
      actor: application.picName || application.name,
      action: "PENDAFTARAN_EO_BARU",
      entity: "Penyelenggara",
      target: application.name,
      detail: `Pengajuan EO & ${normalizedDocs.length} dokumen (${application.jenis}, ${application.city}) oleh ${application.picName} (${application.email}).`,
    }),
  }));

  return application;
}

export function appendAuditLog(state, { action, entity, target, detail, actor = "Super Administrator" }) {
  const now = new Date();
  const formatted = now.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const newLog = {
    id: `log-${Date.now()}`,
    actor,
    action,
    entity,
    target,
    detail,
    createdAt: formatted,
  };
  return [newLog, ...(state.auditLogs || [])].slice(0, 60);
}

export function useAdminStore() {
  const [data, setData] = useState(INITIAL_ADMIN_DATA);

  useEffect(() => {
    const sync = () => setData(readAdminStore());
    sync();
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    data,
    update: updateAdminStore,
    reset: resetAdminStore,
  };
}

export function getAdminCounts(data) {
  const overrides = readEoAppOverridesSafe();
  const dynamicApps = (data.eoApplications || []).filter((a) =>
    String(a.id || "").startsWith("APP-")
  );
  const seenIds = new Set(dynamicApps.map((a) => a.id));
  const mergedApps = [
    ...dynamicApps,
    ...MOCK_EO_APPLICATIONS.filter((m) => !seenIds.has(m.id)),
  ].map((a) => {
    const ov = overrides[a.id];
    return ov?.status ? { ...a, status: ov.status } : a;
  });

  const pendingEoApplications = mergedApps.filter(
    (a) => a.status === "MENUNGGU" || a.status === "MENUNGGU_TINJAUAN"
  ).length;
  const pendingEoDocs = (data.organizers || []).filter(
    (o) => o.statusVerifikasi === "MENUNGGU"
  ).length;
  const pendingEoBankOrName = (data.organizers || []).filter(
    (o) =>
      o.rekening?.status === "MENUNGGU_VERIFIKASI" || Boolean(o.namaPengajuan)
  ).length;

  // TODO: Konfirmasi ke backend bahwa satu EO tidak dapat masuk ke dua antrean
  // sekaligus (Pengajuan EO, Verifikasi Dokumen, atau Rekening & Ganti Nama),
  // sehingga penjumlahan lencana induk "Penyelenggara (EO)" tidak menghitung ganda.
  const pendingEos =
    pendingEoApplications + pendingEoDocs + pendingEoBankOrName;
  const totalOrganizers = (data.organizers || []).length;

  const pendingEvents = (data.events || []).filter(
    (e) => e.status === "PENDING_REVIEW"
  ).length;
  const pendingRefunds = (data.refunds || []).filter(
    (r) => r.status === "DIAJUKAN"
  ).length;
  const pendingPayouts = (data.payouts || []).filter(
    (p) => p.status === "MENUNGGU"
  ).length;
  return {
    pendingEoApplications,
    pendingEoDocs,
    pendingEoBankOrName,
    pendingEos,
    totalOrganizers,
    pendingEvents,
    pendingRefunds,
    pendingPayouts,
    totalActionable:
      pendingEos + pendingEvents + pendingRefunds + pendingPayouts,
  };
}

export function formatRupiah(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function downloadCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
