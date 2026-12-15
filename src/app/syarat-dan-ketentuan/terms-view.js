"use client";

import Link from "next/link";
import {
  ArrowLeft,
  FileText,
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
// oleh tim legal / manajemen Lembaga Manajemen Infaq (LMI).


const TERMS_SECTIONS = [
  {
    id: "ketentuan-umum",
    number: "01",
    title: "Ketentuan Umum & Definisi",
    paragraphs: [
      `Selamat datang di ${BRAND.name}, platform pemesanan tiket, manajemen acara, dan kolaborasi kebaikan yang dikelola di bawah naungan Lembaga Manajemen Infaq (LMI). Dengan mengakses atau menggunakan layanan ini, Anda menyatakan telah membaca, memahami, dan menyetujui seluruh Syarat & Ketentuan yang berlaku.`,
    ],
    points: [
      `Platform: situs web dan layanan digital ${BRAND.name} yang menyediakan informasi acara, pemesanan tiket elektronik, serta fitur pendukung lainnya.`,
      "Pengguna / Pembeli: setiap individu atau pihak yang mengakses platform, membuat akun, atau melakukan pembelian tiket acara.",
      "Penyelenggara (Event Organizer / EO): pihak perorangan, komunitas, atau badan usaha yang telah terverifikasi untuk mempublikasikan dan menyelenggarakan acara melalui platform.",
      "E-Ticket: tiket elektronik resmi berupa kode unik dan/atau QR Code yang diterbitkan setelah pembayaran terkonfirmasi.",
    ],
  },
  {
    id: "akun-pengguna",
    number: "02",
    title: "Akun Pengguna & Keamanan",
    paragraphs: [
      "Untuk menggunakan fitur tertentu seperti pengelolaan pesanan, penyimpanan e-ticket, atau penyelenggaraan acara, Anda perlu mendaftarkan akun dengan data yang benar dan aktif.",
    ],
    points: [
      "Pengguna bertanggung jawab penuh atas kerahasiaan alamat email, kata sandi, dan seluruh aktivitas yang terjadi pada akunnya.",
      "Data yang diberikan saat pendaftaran (nama, email, nomor WhatsApp, maupun dokumen legalitas bagi EO) harus akurat dan dapat dipertanggungjawabkan.",
      `${BRAND.name} berhak menangguhkan atau menonaktifkan akun apabila ditemukan indikasi penyalahgunaan, data palsu, atau pelanggaran terhadap ketentuan ini.`,
    ],
  },
  {
    id: "pemesanan-pembayaran",
    number: "03",
    title: "Pemesanan Tiket & Pembayaran",
    paragraphs: [
      "Seluruh transaksi pembelian tiket dilakukan melalui metode pembayaran resmi yang tersedia pada halaman checkout platform.",
    ],
    points: [
      "Pesanan yang dibuat memiliki batas waktu pembayaran tertentu. Apabila pembayaran tidak diselesaikan hingga batas waktu berakhir, pesanan akan dibatalkan otomatis dan kuota tiket dikembalikan.",
      "Harga tiket dan rincian biaya layanan (jika ada) ditampilkan secara transparan sebelum Anda menyelesaikan pembayaran.",
      "Setelah pembayaran berhasil diverifikasi oleh sistem, e-ticket akan diterbitkan pada halaman Dashboard Pembeli serta dikirimkan ke alamat email yang terdaftar.",
      "Pastikan data pemesan dan peserta yang dimasukkan sudah benar sebelum melakukan pembayaran.",
    ],
  },
  {
    id: "infaq-kebaikan",
    number: "04",
    title: "Infaq Kebaikan (Opsional)",
    paragraphs: [
      `Pada alur pemesanan tertentu, ${BRAND.name} menyediakan opsi partisipasi Infaq Kebaikan yang bersifat 100% sukarela dan tidak memengaruhi keabsahan tiket acara.`,
    ],
    points: [
      "Nominal infaq yang dipilih pengguna dicatat terpisah dari harga tiket pada rincian pesanan dan bukti transaksi.",
      "Dana infaq yang terhimpun dikelola dan disalurkan sesuai program sosial yang dipilih melalui Lembaga Manajemen Infaq (LMI).",
      "Kontribusi infaq yang telah terkonfirmasi pada transaksi sukses mengikuti ketentuan penyaluran dana sosial LMI.",
    ],
  },
  {
    id: "pembatalan-refund",
    number: "05",
    title: "Pembatalan, Penundaan & Pengembalian Dana",
    paragraphs: [
      "Ketentuan pembatalan dan pengembalian dana (refund) mengacu pada kebijakan masing-masing acara serta ketentuan resmi platform.",
    ],
    points: [
      "Apabila acara dibatalkan oleh Penyelenggara, pembeli berhak memperoleh pengembalian dana tiket sesuai mekanisme dan jangka waktu proses yang ditetapkan.",
      "Apabila terjadi perubahan jadwal atau lokasi acara, pemberitahuan akan disampaikan melalui email/kontak terdaftar bersama pilihan kelanjutan tiket.",
      "Permintaan pembatalan atas inisiatif pembeli tunduk pada syarat khusus yang dicantumkan Penyelenggara pada halaman detail acara.",
      "[Template: Tambahkan rincian SLA hari kerja refund dan potongan biaya administrasi bank/payment gateway bila berlaku.]",
    ],
  },
  {
    id: "ketentuan-eo",
    number: "06",
    title: "Ketentuan Penyelenggara Acara (EO)",
    paragraphs: [
      "Setiap pihak yang mendaftar sebagai Penyelenggara wajib melewati proses verifikasi identitas, legalitas, dan rekening pencairan dana oleh tim admin.",
    ],
    points: [
      "Penyelenggara menjamin bahwa acara yang dipublikasikan memiliki izin yang sah, tidak melanggar hukum, dan tidak bertentangan dengan norma serta nilai Lembaga Manajemen Infaq.",
      "Penyelenggara bertanggung jawab penuh atas pelaksanaan acara, keakuratan informasi jadwal/lokasi, kuota peserta, serta pelayanan di lokasi acara.",
      "Pencairan dana hasil penjualan tiket dilakukan ke rekening terverifikasi sesuai jadwal pencairan dan dikurangi biaya platform yang berlaku.",
      "[Template: Tambahkan rincian jadwal settlement H+... setelah acara selesai dan ketentuan penahanan dana bila ada sengketa.]",
    ],
  },
  {
    id: "larangan-penggunaan",
    number: "07",
    title: "Larangan & Pencegahan Penyalahgunaan",
    paragraphs: [
      "Demi menjaga keamanan dan kenyamanan seluruh pengguna, setiap pihak dilarang melakukan tindakan berikut di dalam platform:",
    ],
    points: [
      "Menggandakan, memalsukan, atau memperjualbelikan ulang e-ticket secara tidak sah.",
      "Mengunggah konten yang mengandung unsur penipuan, pelanggaran hak cipta, ujaran kebencian, atau melanggar peraturan perundang-undangan di Indonesia.",
      "Mencoba mengakses sistem, data pengguna lain, atau celah keamanan platform tanpa otorisasi resmi.",
    ],
  },
  {
    id: "hki-tanggung-jawab",
    number: "08",
    title: "Hak Kekayaan Intelektual & Batasan Tanggung Jawab",
    paragraphs: [
      `Seluruh elemen merek, logo, desain antarmuka, kode, dan materi milik ${BRAND.name} dilindungi oleh hukum hak kekayaan intelektual yang berlaku.`,
      `${BRAND.name} bertindak sebagai penyedia platform manajemen acara dan sistem tiket. Tanggung jawab teknis penyelenggaraan acara di lapangan berada pada masing-masing Penyelenggara, kecuali dinyatakan lain secara tertulis.`,
    ],
  },
  {
    id: "perubahan-hukum",
    number: "09",
    title: "Perubahan Ketentuan & Hukum yang Berlaku",
    paragraphs: [
      `${BRAND.name} dapat memperbarui Syarat & Ketentuan ini sewaktu-waktu sesuai perkembangan layanan maupun peraturan perundang-undangan. Perubahan akan berlaku sejak dipublikasikan pada halaman ini.`,
      "Syarat & Ketentuan ini diatur dan ditafsirkan berdasarkan hukum yang berlaku di Negara Kesatuan Republik Indonesia.",
    ],
  },
];

const TERMS_TOC_ITEMS = [
  ...TERMS_SECTIONS.map((section) => ({
    id: section.id,
    number: section.number,
    title: section.title,
  })),
  { id: "kontak-legal", number: "10", title: "Kontak & Pertanyaan" },
];

const TERMS_SECTION_IDS = TERMS_TOC_ITEMS.map((item) => item.id);

export default function TermsView() {
  const [activeId, setActiveId] = useActiveSection(TERMS_SECTION_IDS);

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
                Syarat &amp; Ketentuan Layanan
              </h1>
              <p className="max-w-3xl mx-auto text-xs sm:text-sm leading-relaxed text-slate-600 text-center">
                Aturan penggunaan layanan pemesanan tiket, fitur Infaq Kebaikan, serta
                penyelenggaraan acara pada platform <strong>{BRAND.name}</strong> di bawah
                naungan Lembaga Manajemen Infaq (LMI).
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
                aria-label="Daftar isi syarat dan ketentuan"
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs"
              >
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Daftar Isi
                </p>
                <ul className="mt-3 space-y-1">
                  {TERMS_TOC_ITEMS.map((item) => {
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
                  <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>Transparansi &amp; Amanah</span>
                </div>
                <p className="leading-relaxed text-emerald-900/90 text-justify">
                  Setiap transaksi tiket dan infaq tercatat jelas dan dikelola secara
                  profesional bersama Lembaga Manajemen Infaq (LMI).
                </p>
              </div>
            </aside>

            {/* Isi Pasal */}
            <div className="min-w-0 lg:col-span-8 space-y-4">
              {TERMS_SECTIONS.map((section) => (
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

                  {Array.isArray(section.points) && section.points.length > 0 && (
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

              {/* Pasal 10: Kontak & Bantuan */}
              <article
                id="kontak-legal"
                className="scroll-mt-24 rounded-2xl border border-brand-200/80 bg-white p-5 sm:p-6 shadow-2xs space-y-4"
              >
                <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 border border-brand-200/70 font-mono text-xs font-extrabold text-brand-700">
                    10
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Kontak &amp; Pertanyaan
                  </h2>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-slate-600 text-justify">
                  Apabila Anda memiliki pertanyaan, masukan, atau permintaan klarifikasi
                  terkait Syarat &amp; Ketentuan ini, silakan hubungi tim layanan{" "}
                  <strong>{BRAND.name}</strong> melalui kanal resmi berikut:
                </p>

                <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                  <li className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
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
                      Gedung Sehati, Jl. Barata Jaya XXII No.20 Lt. 3, Baratajaya, Kec.
                      Gubeng, Surabaya, Jawa Timur 60284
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
                    href="/faq"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                  >
                    Lihat FAQ &amp; Bantuan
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
