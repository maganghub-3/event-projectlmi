"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  HelpCircle,
  Mail,
  MessageCircle,
  Search,
  X,
} from "lucide-react";
import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import Button from "@/components/ui/button";
import { BRAND } from "@/constants/brand";

export const FAQ_ITEMS = [
  {
    id: "event-dibatalkan",
    q: "Gimana kalau acaraku mendadak ditunda atau dibatalkan promotor?",
    a: `Tenang saja! Di ${BRAND.name} ada Garansi Pengembalian 100%. Jika ada perubahan jadwal atau pembatalan dari pihak penyelenggara, dana tiketmu akan dikembalikan penuh sesuai mekanisme refund yang berlaku tanpa potongan tersembunyi.`,
  },
  {
    id: "cetak-tiket",
    q: "Apakah e-ticket perlu dicetak di atas kertas?",
    a: "Sama sekali tidak perlu! Kamu cukup memperlihatkan barcode atau QR Code yang dikirim ke email maupun yang tersimpan di Dashboard Pembeli langsung dari layar smartphone saat berada di gerbang masuk acara.",
  },
  {
    id: "transfer-tiket",
    q: "Apakah tiket bisa dipindahtangankan ke teman?",
    a: "Bisa! Selama ketentuan acara dari penyelenggara memperbolehkannya, kamu dapat mengajukan pemindahtanganan tiket melalui halaman akun dengan melengkapi data penerima tiket yang baru sebelum acara dimulai.",
  },
  {
    id: "metode-pembayaran",
    q: "Metode pembayaran apa saja yang didukung?",
    a: "Kami mendukung QRIS (BCA, GoPay, OVO, Dana, ShopeePay), Transfer Bank Virtual Account, Kartu Kredit/Debit, serta pembayaran melalui gerai minimarket sesuai kanal pembayaran resmi yang tersedia di halaman checkout.",
  },
  {
    id: "cek-tiket",
    q: "Di mana saya bisa melihat e-ticket yang sudah dibeli?",
    a: "Setelah pembayaran terkonfirmasi, e-ticket otomatis muncul di menu Dashboard Pembeli pada bagian Tiket Saya serta dikirimkan ke alamat email yang kamu gunakan saat memesan.",
  },
  {
    id: "batas-waktu-bayar",
    q: "Berapa lama batas waktu penyelesaian pembayaran?",
    a: "Setiap pesanan memiliki batas waktu sesi pembayaran yang ditampilkan langsung pada halaman checkout. Jika melewati batas waktu tersebut tanpa pembayaran, pesanan akan dibatalkan otomatis dan kuota tiket kembali tersedia.",
  },
  {
    id: "infaq-opsional",
    q: "Apakah Infaq Kebaikan bersifat wajib saat membeli tiket?",
    a: "Tidak wajib. Infaq Kebaikan bersifat 100% sukarela dan dapat dilewati kapan saja. Jika kamu memilih berpartisipasi, nominal infaq dicatat terpisah dari harga tiket dan disalurkan melalui program sosial Lembaga Manajemen Infaq (LMI).",
  },
  {
    id: "cara-refund",
    q: "Bagaimana cara mengajukan pengembalian dana (refund)?",
    a: "Kamu dapat mengajukan refund melalui menu Bantuan pada Dashboard Pembeli atau menghubungi tim layanan pelanggan kami dengan menyertakan nomor pesanan serta alamat email pendaftaran.",
  },
  {
    id: "daftar-eo",
    q: "Bagaimana cara mendaftar menjadi Penyelenggara (EO)?",
    a: "Klik menu 'Daftar Jadi EO' pada footer atau buka halaman pendaftaran penyelenggara, isi profil organisasi serta data PIC, lalu unggah dokumen legalitas (KTP PIC, NPWP, dan dokumen legalitas PDF) beserta data rekening pencairan.",
  },
  {
    id: "verifikasi-eo",
    q: "Berapa lama proses verifikasi pengajuan EO?",
    a: "Tim admin kami meninjau kelengkapan dokumen pengajuan penyelenggara dalam kisaran 1 hingga 2 hari kerja. Setelah disetujui, informasi aktivasi akun EO akan dikirimkan ke email PIC yang didaftarkan.",
  },
  {
    id: "lupa-sandi",
    q: "Bagaimana jika saya lupa kata sandi akun?",
    a: "Gunakan fitur 'Lupa Kata Sandi' pada halaman masuk untuk menerima tautan pengaturan ulang kata sandi melalui alamat email yang terdaftar di akunmu.",
  },
];

export default function FaqView() {
  const [searchQuery, setSearchQuery] = useState("");
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0].id);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredFaqs = useMemo(() => {
    if (!normalizedQuery) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        item.q.toLowerCase().includes(normalizedQuery) ||
        item.a.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col font-sans overflow-x-clip">
      <Navbar />

      <main className="flex-1 min-w-0">
        {/* 1. HERO HEADER */}
        <section className="bg-white border-b border-slate-200/80 py-12 sm:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-5">
            <Link
              href="/landing"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="space-y-3">
              

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 text-center">
                Frequently Asked Question (FAQ)
              </h1>
              <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-slate-600 text-center">
                Temukan jawaban cepat untuk pertanyaan yang paling sering diajukan
                seputar pembelian e-ticket, pembayaran, Infaq Kebaikan, refund, hingga
                pendaftaran Penyelenggara Acara di <strong>{BRAND.name}</strong>.
              </p>
            </div>

          </div>
        </section>

        {/* 2. DAFTAR SEMUA FAQ (SATU KESATUAN) */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
          {normalizedQuery && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
              <p className="font-semibold text-slate-700">
                Menampilkan <strong>{filteredFaqs.length}</strong> hasil untuk{" "}
                <span className="text-brand-700">
                  &ldquo;{searchQuery.trim()}&rdquo;
                </span>
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="font-bold text-brand-700 hover:underline cursor-pointer"
              >
                Tampilkan semua
              </button>
            </div>
          )}

          {filteredFaqs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-2xs space-y-2.5">
              <HelpCircle
                className="mx-auto h-9 w-9 text-slate-300"
                aria-hidden="true"
              />
              <p className="text-sm font-extrabold text-slate-900">
                Pertanyaan tidak ditemukan
              </p>
              <p className="text-xs text-slate-500">
                Coba kata kunci lain atau hubungi tim kami langsung untuk bantuan
                lebih lanjut.
              </p>
              <div className="pt-2">
                <Button
                  href="/hubungi-kami"
                  variant="primary"
                  size="sm"
                  rounded="xl"
                >
                  Hubungi Tim Kami
                </Button>
              </div>
            </div>
          ) : (
            <div className="w-full space-y-3">
              {filteredFaqs.map((faq) => {
                const isOpen = normalizedQuery ? true : openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="w-full rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-slate-900 hover:text-brand-700 transition-colors cursor-pointer"
                    >
                      <span className="leading-snug">{faq.q}</span>
                      <span
                        className={`shrink-0 p-1.5 rounded-full bg-slate-100 text-slate-500 transition-transform duration-300 ${
                          isOpen
                            ? "rotate-180 bg-brand-100 text-brand-700"
                            : ""
                        }`}
                      >
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>

                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                        isOpen
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-slate-100 text-xs sm:text-sm leading-relaxed text-slate-600 text-justify">
                          {faq.a}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
