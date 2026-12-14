"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import Button from "@/components/ui/button";
import { BRAND } from "@/constants/brand";
import { useActiveSection } from "@/lib/useActiveSection";

// TODO: Ganti seluruh isi template di bawah dengan naskah final yang telah disetujui
// oleh tim legal / Petugas Perlindungan Data Pribadi (DPO) Lembaga Manajemen Infaq (LMI).

const PRIVACY_SECTIONS = [
  {
    id: "pendahuluan",
    number: "01",
    title: "Pendahuluan & Ruang Lingkup",
    paragraphs: [
      `${BRAND.name}, di bawah naungan Lembaga Manajemen Infaq (LMI), berkomitmen menghormati dan melindungi privasi serta keamanan data pribadi seluruh pengunjung, pembeli tiket, donatur Infaq Kebaikan, maupun Penyelenggara Acara (Event Organizer / EO).`,
      "Kebijakan Privasi ini menjelaskan bagaimana kami mengumpulkan, menggunakan, menyimpan, melindungi, dan membagikan data pribadi Anda saat menggunakan layanan kami.",
    ],
  },
  {
    id: "data-yang-dikumpulkan",
    number: "02",
    title: "Data Pribadi yang Kami Kumpulkan",
    paragraphs: [
      "Jenis data yang kami kumpulkan bergantung pada layanan atau fitur yang Anda gunakan di dalam platform:",
    ],
    points: [
      "Data Akun & Identitas Pengguna: nama lengkap, alamat email, nomor handphone/WhatsApp, kota domisili, serta kata sandi yang tersimpan dalam bentuk terenkripsi (hash).",
      "Data Pemesanan & Peserta Acara: rincian tiket yang dibeli, data peserta (seperti nama, email, nomor WhatsApp, dan informasi tambahan yang diminta penyelenggara), riwayat transaksi, serta nominal Infaq Kebaikan bila disertakan.",
      "Data Verifikasi Penyelenggara (EO): profil organisasi, kontak penanggung jawab (PIC), berkas identitas dan legalitas (seperti KTP PIC, NPWP, akta/SK/surat izin), serta informasi rekening bank pencairan dana.",
      "Data Teknis & Aktivitas: alamat IP, jenis perangkat dan peramban, waktu akses, serta log interaksi yang diperlukan untuk keamanan sistem dan pemecahan kendala teknis.",
    ],
  },
  {
    id: "tujuan-penggunaan",
    number: "03",
    title: "Tujuan Penggunaan Data",
    paragraphs: [
      "Kami memproses data pribadi Anda secara terbatas dan proporsional hanya untuk tujuan berikut:",
    ],
    points: [
      "Membuat dan mengelola akun pengguna, memverifikasi akses masuk, serta memproses pemesanan tiket dan penerbitan e-ticket/QR Code.",
      "Memproses pembayaran, pengiriman notifikasi status pesanan, bukti transaksi, serta penyaluran dana Infaq Kebaikan sesuai program yang dipilih.",
      "Melakukan verifikasi kelayakan dan legalitas calon Penyelenggara (EO) serta memproses pencairan dana hasil penjualan tiket.",
      "Menyediakan layanan bantuan pelanggan, menindaklanjuti pengaduan atau permintaan pengembalian dana (refund), serta mencegah transaksi curang atau penyalahgunaan sistem.",
      "Mengirimkan informasi acara atau pembaruan layanan apabila Anda secara sadar berlangganan newsletter (yang dapat dibatalkan kapan saja).",
    ],
  },
  {
    id: "keamanan-data",
    number: "04",
    title: "Perlindungan Data Sensitif & Keamanan Sistem",
    paragraphs: [
      "Kami menerapkan langkah pengamanan teknis dan organisasional yang wajar untuk melindungi data pribadi dari akses tidak sah, pengubahan, pengungkapan, maupun kehilangan.",
    ],
    points: [
      "Kata sandi akun disimpan dalam bentuk terenkripsi satu arah sehingga tidak dapat dilihat secara langsung oleh admin maupun pihak lain.",
      "Dokumen identitas dan legalitas EO (KTP, NPWP, surat legalitas) bersifat rahasia, tidak pernah ditampilkan ke publik, dan hanya dapat diakses terbatas oleh petugas verifikasi berwenang.",
      "Nomor rekening pencairan dana ditampilkan tersamar secara bawaan di panel admin dan pembukaannya dibatasi serta dicatat untuk keperluan verifikasi.",
      "[Template: Tambahkan detail standar keamanan infrastruktur server, backup, dan prosedur penanganan insiden data sesuai kebijakan TI LMI.]",
    ],
  },
  {
    id: "pembagian-data",
    number: "05",
    title: "Pembagian Data kepada Pihak Ketiga",
    paragraphs: [
      `${BRAND.name} tidak menjual atau menyewakan data pribadi Anda kepada pihak mana pun. Data hanya dapat dibagikan secara terbatas apabila diperlukan untuk:`,
    ],
    points: [
      "Penyelenggara Acara (EO) terkait: sebatas data pemesan/peserta yang dibutuhkan untuk validasi tiket, registrasi ulang (check-in), dan pelaksanaan acara yang Anda ikuti.",
      "Penyedia Layanan Pembayaran (Payment Gateway) & Perbankan: untuk memverifikasi dan menyelesaikan transaksi pembayaran tiket maupun pencairan dana.",
      "Penyedia Layanan Komunikasi & Infrastruktur: seperti pengiriman email e-ticket, notifikasi akun, atau penyimpanan cloud yang terikat kewajiban kerahasiaan.",
      "Kewajiban Hukum: apabila diwajibkan oleh peraturan perundang-undangan, perintah pengadilan, atau permintaan resmi aparat penegak hukum yang sah.",
    ],
  },
  {
    id: "cookie-penyimpanan",
    number: "06",
    title: "Cookie & Penyimpanan Lokal Browser",
    paragraphs: [
      "Platform menggunakan cookie dan teknologi penyimpanan browser serupa untuk menjaga sesi masuk Anda tetap aktif, menyimpan draf pemesanan sementara, serta menjaga kenyamanan navigasi antarmuka.",
      "Anda dapat mengatur atau menonaktifkan cookie melalui pengaturan peramban Anda, namun sebagian fitur seperti sesi login atau proses checkout mungkin tidak berfungsi optimal apabila cookie penting dinonaktifkan.",
    ],
  },
  {
    id: "retensi-data",
    number: "07",
    title: "Penyimpanan & Masa Retensi Data",
    paragraphs: [
      "Kami menyimpan data pribadi Anda selama akun masih aktif atau sepanjang masih diperlukan untuk memenuhi tujuan pemrosesan, penyelesaian transaksi, pelaporan keuangan, audit lembaga, serta kepatuhan terhadap peraturan perundang-undangan di Indonesia.",
      "[Template: Cantumkan periode retensi spesifik, misalnya retensi data transaksi dan dokumen keuangan minimal 5 tahun sesuai ketentuan perpajakan/audit, serta mekanisme penghapusan atau anonimisasi setelah masa retensi berakhir.]",
    ],
  },
  {
    id: "hak-pengguna",
    number: "08",
    title: "Hak Anda sebagai Pemilik Data Pribadi",
    paragraphs: [
      "Sesuai dengan ketentuan perlindungan data pribadi yang berlaku di Indonesia, Anda memiliki hak untuk:",
    ],
    points: [
      "Mengakses dan memperoleh informasi mengenai data pribadi Anda yang tersimpan di akun Anda.",
      "Memperbarui, melengkapi, atau memperbaiki ketidakakuratan data pribadi melalui halaman profil akun atau dengan menghubungi tim kami.",
      "Menarik persetujuan atas pengiriman informasi promosi/newsletter kapan saja.",
      "Mengajukan permintaan penonaktifan atau penghapusan akun beserta data pribadi Anda, dengan tetap memperhatikan kewajiban penyimpanan catatan transaksi berdasarkan hukum yang berlaku.",
    ],
  },
  {
    id: "perubahan-kebijakan",
    number: "09",
    title: "Perubahan Kebijakan Privasi",
    paragraphs: [
      "Kami dapat memperbarui Kebijakan Privasi ini dari waktu ke waktu untuk menyesuaikan dengan perkembangan fitur layanan, praktik keamanan, maupun peraturan perundang-undangan yang berlaku.",
      "Setiap pembaruan akan ditampilkan pada halaman ini beserta tanggal pembaruan terakhir. Penggunaan layanan secara berkelanjutan setelah pembaruan menandakan persetujuan Anda terhadap kebijakan yang diperbarui.",
    ],
  },
];

const PRIVACY_TOC_ITEMS = [
  ...PRIVACY_SECTIONS.map((section) => ({
    id: section.id,
    number: section.number,
    title: section.title,
  })),
  { id: "kontak-privasi", number: "10", title: "Kontak Privasi & Pengaduan" },
];

const PRIVACY_SECTION_IDS = PRIVACY_TOC_ITEMS.map((item) => item.id);

export default function PrivacyView() {
  const [activeId, setActiveId] = useActiveSection(PRIVACY_SECTION_IDS);

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col font-sans overflow-x-clip">
      <Navbar />

      <main className="flex-1 min-w-0">
        {/* 1. HERO HEADER */}
        <section className="bg-white border-b border-slate-200/80 py-12 sm:py-16">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-5">
            <Link
              href="/landing"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="space-y-3">
              

              <h1 className="text-2xl text-center sm:text-4xl font-black tracking-tight text-slate-900">
                Kebijakan Privasi
              </h1>
              <p className="mx-auto max-w-3xl text-xs sm:text-sm leading-relaxed text-slate-600 text-center">
                Penjelasan mengenai bagaimana <strong>{BRAND.name}</strong> di
                bawah naungan Lembaga Manajemen Infaq (LMI) mengumpulkan,
                mengelola, dan melindungi data pribadi Anda saat menggunakan
                layanan kami.
              </p>
            </div>

            
          </div>
        </section>

        {/* 2. KONTEN UTAMA: DAFTAR ISI (KIRI) + PASAL (KANAN) */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Sidebar Daftar Isi */}
            <aside className="min-w-0 lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <nav
                aria-label="Daftar isi kebijakan privasi"
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs"
              >
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Daftar Isi
                </p>
                <ul className="mt-3 space-y-1">
                  {PRIVACY_TOC_ITEMS.map((item) => {
                    const isActive = activeId === item.id;
                    return (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          aria-current={isActive ? "location" : undefined}
                          onClick={() => setActiveId(item.id)}
                          className={`flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-xs transition ${
                            isActive
                              ? "bg-brand-50 font-bold text-brand-700 ring-1 ring-brand-200/80"
                              : "font-semibold text-slate-700 hover:bg-brand-50/60 hover:text-brand-700"
                          }`}
                        >
                          <span
                            className={`font-mono text-[11px] font-bold shrink-0 ${
                              isActive ? "text-brand-700" : "text-slate-400"
                            }`}
                          >
                            {item.number}
                          </span>
                          <span className="leading-snug">{item.title}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="hidden lg:block rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 text-xs text-emerald-950 space-y-1.5">
                <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
                  <ShieldCheck
                    className="h-4 w-4 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>Komitmen Kerahasiaan Data</span>
                </div>
                <p className="leading-relaxed text-emerald-900/90 text-justify">
                  Data identitas, transaksi, dan dokumen legalitas Anda hanya
                  digunakan untuk operasional layanan resmi LMI Event dan tidak
                  pernah diperjualbelikan.
                </p>
              </div>
            </aside>

            {/* Isi Bagian */}
            <div className="min-w-0 lg:col-span-8 space-y-4">
              {PRIVACY_SECTIONS.map((section) => (
                <article
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs space-y-3"
                >
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 border border-brand-200/70 font-mono text-xs font-extrabold text-brand-700">
                      {section.number}
                    </span>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                      {section.title}
                    </h2>
                  </div>

                  {section.paragraphs?.map((text, idx) => (
                    <p
                      key={idx}
                      className="text-xs sm:text-sm leading-relaxed text-slate-600 text-justify"
                    >
                      {text}
                    </p>
                  ))}

                  {Array.isArray(section.points) &&
                    section.points.length > 0 && (
                      <ul className="space-y-2 pt-1 text-xs sm:text-sm leading-relaxed text-slate-600 text-justify">
                        {section.points.map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span
                              aria-hidden="true"
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                            />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                </article>
              ))}

              {/* Bagian 10: Kontak Privasi & Pengaduan */}
              <article
                id="kontak-privasi"
                className="scroll-mt-24 rounded-2xl border border-brand-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4"
              >
                <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 border border-brand-200/70 font-mono text-xs font-extrabold text-brand-700">
                    10
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Kontak Privasi &amp; Pengaduan
                  </h2>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-slate-600 text-justify">
                  Jika Anda ingin mengajukan pertanyaan terkait pengelolaan data
                  pribadi, pembaruan data, atau permintaan penghapusan akun,
                  silakan hubungi tim <strong>{BRAND.name}</strong> melalui
                  kanal resmi berikut:
                </p>

                <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                  <li className="flex items-center gap-2.5">
                    <Mail
                      className="h-4 w-4 shrink-0 text-brand-700"
                      aria-hidden="true"
                    />
                    <a
                      href="mailto:info@lmizakat.id"
                      className="font-semibold text-brand-700 hover:underline break-all"
                    >
                      info@lmizakat.id
                    </a>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <MessageCircle
                      className="h-4 w-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <a
                      href="https://wa.me/6282230000909"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-slate-800 hover:text-brand-700 hover:underline"
                    >
                      +62 822-3000-0909
                    </a>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed text-slate-600">
                      Gedung Sehati, Jl. Barata Jaya XXII No.20 Lt. 3,
                      Baratajaya, Kec. Gubeng, Surabaya, Jawa Timur 60284
                    </span>
                  </li>
                </ul>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <Button
                    href="/hubungi-kami"
                    variant="primary"
                    size="sm"
                    rounded="xl"
                  >
                    Hubungi Kami
                  </Button>
                  <Button
                    href="/syarat-dan-ketentuan"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                  >
                    Baca Syarat &amp; Ketentuan
                  </Button>
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
