"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Mail, MapPin, Phone } from "lucide-react";
import { BRAND } from "@/constants/brand";
import notify from "@/lib/sweetalert";

const EXPLORE_LINKS = [
  { label: "Semua Event", href: "/explore" },
  { label: "Kajian & Amal", href: "/explore?c=kajian" },
  { label: "Musik & Konser", href: "/explore?c=musik" },
  { label: "Festival & Kuliner", href: "/explore?c=festival" },
  { label: "Workshop & Kelas", href: "/explore?c=workshop" },
  { label: "Olahraga & Lari", href: "/explore?c=olahraga" },
];

const ABOUT_LINKS = [
  { label: "Tentang LMI Event", href: "/tentang-kami" },
  { label: "Daftar Jadi EO", href: "/penyelenggara/daftar" },
  { label: "Berita & Liputan", href: "/#blog" },
  { label: "Kemitraan & Kolaborasi", href: "/hubungi-kami" },
];

const HELP_LINKS = [
  { label: "Syarat & Ketentuan", href: "/syarat-dan-ketentuan" },
  { label: "Kebijakan Privasi", href: "/kebijakan-privasi" },
  { label: "FAQ", href: "/faq" },
  { label: "Validasi Tiket", href: "/validasi-tiket" },
];

const LINK_COLUMNS = [
  { title: "Jelajahi", links: EXPLORE_LINKS },
  { title: "Tentang Kami", links: ABOUT_LINKS },
  { title: "Informasi", links: HELP_LINKS },
];

const LEGAL_LINKS = [
  { label: "Kebijakan Privasi", href: "/kebijakan-privasi" },
  { label: "Syarat & Ketentuan", href: "/syarat-dan-ketentuan" },
  { label: "Kebijakan Cookie", href: "/#bantuan" },
];

const SOCIAL_LINKS = [
  {
    name: "WhatsApp",
    href: "https://wa.me/6281234567890",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4.5 w-4.5" aria-hidden="true">
        <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.82 14.12c-.25.7-1.45 1.34-2.01 1.42-.51.08-1.17.11-1.89-.12-.44-.14-1-.33-1.72-.64-3.02-1.3-4.99-4.33-5.14-4.53-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.61-.38.81-.38.2 0 .4 0 .58.01.19.01.44-.07.69.53.25.6.86 2.1.94 2.25.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.31.32-.13.62.18.3.79 1.3 1.7 2.11 1.17 1.04 2.15 1.36 2.45 1.51.3.15.48.13.66-.08.18-.2.76-.88.96-1.19.2-.3.4-.25.68-.15.28.1 1.77.83 2.07.98.3.15.5.23.58.35.08.13.08.73-.17 1.43Z" />
      </svg>
    ),
  },
  
  {
    name: "Instagram",
    href: "https://instagram.com",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5" aria-hidden="true">
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
  {
    name: "YouTube",
    href: "https://youtube.com",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4.5 w-4.5" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
];

const FOCUS =
  "rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

const LINK_STYLE = `inline-block text-sm text-white/80 transition-colors hover:text-white hover:underline hover:decoration-gold hover:decoration-2 hover:underline-offset-4 ${FOCUS}`;

/**
 * Footer LMI Event — struktur 5 kolom (Brand & Kontak, Jelajahi, Tentang Kami, Bantuan, Newsletter)
 * dengan baris legal ringkas di bagian bawah.
 */
export default function SiteFooter() {
  const [email, setEmail] = useState("");

  const handleSubscribe = (e) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      notify.error("Masukkan alamat email yang valid terlebih dahulu.");
      return;
    }
    notify.toast(`Terima kasih! Info event terbaru akan dikirim ke ${cleaned}.`);
    setEmail("");
  };

  return (
    <footer className="mt-auto border-t border-white/10 bg-brand-800 text-white/80">
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
        {/* Bagian Utama: 5 Kolom Informasi dengan jarak lega */}
        <div className="grid grid-cols-1 gap-y-12 py-16 sm:grid-cols-2 sm:gap-x-10 sm:py-20 lg:grid-cols-[1.5fr_0.9fr_0.95fr_0.95fr_1.3fr] lg:gap-x-12 xl:gap-x-14">
          {/* Kolom 1: Brand, Deskripsi Singkat, Kontak, & Sosial Media */}
          <div className="space-y-6 sm:col-span-2 lg:col-span-1">
            <Link
              href="/#beranda"
              className={`inline-flex w-fit ${FOCUS}`}
              aria-label={`${BRAND.name} - Beranda`}
            >
              <Image
                src="/images/lmi-logo.png"
                alt="LMI Event - Lembaga Manajemen Infaq"
                width={116}
                height={56}
                className="h-auto w-28"
              />
            </Link>

            <p className="max-w-xs text-sm leading-relaxed text-white/75">
              Grab Your Next Exciting Moments.
            </p>

            {/* Detail Kontak */}
            <ul className="space-y-3.5 text-sm leading-relaxed text-white/80">
              <li>
                <a
                  href="mailto:info@lmizakat.id"
                  className={`inline-flex items-center gap-3 transition-colors hover:text-white ${FOCUS}`}
                >
                  <Mail className="h-4 w-4 shrink-0 text-white/90" aria-hidden="true" />
                  <span>info@lmizakat.id</span>
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="mt-1 h-4 w-4 shrink-0 text-white/90" aria-hidden="true" />
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <a
                    href="https://wa.me/6282230000909"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`transition-colors hover:text-white ${FOCUS}`}
                  >
                    +62 822-3000-0909
                  </a>
                  <span aria-hidden="true" className="text-white/35">|</span>
                  <a
                    href="https://wa.me/6282313750171"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`transition-colors hover:text-white ${FOCUS}`}
                  >
                    +62 823-1375-0171
                  </a>
                </div>
              </li>
              <li>
                <a
                  href="https://maps.app.goo.gl/sFQs8b6D5RfVDiYs6"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-start gap-3 transition-colors hover:text-white hover:decoration-2 hover:underline-offset-4 ${FOCUS}`}
                >
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-white/90" aria-hidden="true" />
                  <span className="leading-relaxed">
                    Gedung Sehati, Jl. Barata Jaya XXII No.20 Lt. 3, Baratajaya, Kec. Gubeng, Surabaya, Jawa Timur 60284
                  </span>
                </a>
              </li>
            </ul>

            {/* Ikon Media Sosial Minimalis */}
            <ul className="flex items-center gap-5 pt-2" aria-label="Media sosial LMI Event">
              {SOCIAL_LINKS.map((soc) => (
                <li key={soc.name}>
                  <a
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={soc.name}
                    title={soc.name}
                    className={`inline-flex items-center justify-center text-white/80 transition hover:text-gold ${FOCUS}`}
                  >
                    {soc.icon}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Kolom 2–4: Jelajahi, Tentang Kami, Bantuan */}
          {LINK_COLUMNS.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
                {group.title}
              </h3>
              <div className="mt-3 mb-6 h-px w-6 bg-gold/80" aria-hidden="true" />
              <ul className="space-y-3">
                {group.links.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href} className={LINK_STYLE}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {/* Kolom 5: Newsletter */}
          <div className="sm:col-span-2 lg:col-span-1">
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
              Newsletter
            </h3>
            <div className="mt-3 mb-6 h-px w-6 bg-gold/80" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-white/75">
              Berlangganan untuk info kajian, event terbaru, dan penawaran eksklusif LMI Event.
            </p>

            <form
              onSubmit={handleSubscribe}
              className="mt-5 flex items-center gap-1 rounded-xl border border-white/30 bg-white/8 p-1 transition focus-within:border-gold focus-within:bg-white/12"
            >
              <label htmlFor="footer-newsletter-email" className="sr-only">
                Alamat email untuk berlangganan newsletter
              </label>
              <input
                id="footer-newsletter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Masukkan email Anda"
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-white/55 outline-none"
              />
              <button
                type="submit"
                aria-label="Berlangganan newsletter"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-900 transition hover:bg-gold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        {/* Baris Bawah: Hak Cipta & Tautan Legal */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 py-7 text-center text-xs text-white/65 sm:flex-row sm:text-left">
          <p className="leading-relaxed">
            &copy; 2026 {BRAND.name} &middot; Lembaga Manajemen Infaq
          </p>

          <nav
            aria-label="Tautan legal"
            className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 sm:justify-end"
          >
            {LEGAL_LINKS.map((item, idx) => (
              <span key={item.label} className="inline-flex items-center gap-2.5">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-white/30">
                    |
                  </span>
                )}
                <Link
                  href={item.href}
                  className={`transition-colors hover:text-white hover:underline hover:decoration-gold hover:decoration-2 hover:underline-offset-4 ${FOCUS}`}
                >
                  {item.label}
                </Link>
              </span>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
