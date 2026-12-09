"use client";

import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@/constants/brand";
import { EVENT_CATEGORIES } from "@/constants/event-categories";

const EXPLORE_LINKS = [
  ...EVENT_CATEGORIES.slice(0, 4).map((cat) => ({
    label: cat.label,
    href: `/explore?c=${cat.id}`,
  })),
  { label: "Explore Semua Event", href: "/explore" },
];

const SERVICE_LINKS = [
  { label: "Pesanan & Tiket Saya", href: "/pesanan" },
  { label: "Daftar Jadi EO", href: "/penyelenggara/daftar" },
  { label: "Validasi Tiket", href: "/#bantuan" },
  { label: "FAQ & Bantuan", href: "/#bantuan" },
];

const COMPANY_LINKS = [
  { label: "Tentang Kami", href: "/tentang-kami" },
  { label: "Hubungi Kami", href: "/hubungi-kami" },
  { label: "Syarat & Ketentuan", href: "/#bantuan" },
  { label: "Kebijakan Privasi", href: "/#bantuan" },
];

const LINK_COLUMNS = [
  { title: "Jelajahi", links: EXPLORE_LINKS },
  { title: "Layanan", links: SERVICE_LINKS },
  { title: "LMI Event", links: COMPANY_LINKS },
];

const SOCIAL_LINKS = [
  {
    name: "WhatsApp",
    href: "https://wa.me/6281234567890",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.82 14.12c-.25.7-1.45 1.34-2.01 1.42-.51.08-1.17.11-1.89-.12-.44-.14-1-.33-1.72-.64-3.02-1.3-4.99-4.33-5.14-4.53-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.61-.38.81-.38.2 0 .4 0 .58.01.19.01.44-.07.69.53.25.6.86 2.1.94 2.25.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.31.32-.13.62.18.3.79 1.3 1.7 2.11 1.17 1.04 2.15 1.36 2.45 1.51.3.15.48.13.66-.08.18-.2.76-.88.96-1.19.2-.3.4-.25.68-.15.28.1 1.77.83 2.07.98.3.15.5.23.58.35.08.13.08.73-.17 1.43Z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    href: "https://instagram.com",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
  {
    name: "TikTok",
    href: "https://tiktok.com",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    ),
  },
  {
    name: "X",
    href: "https://x.com",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    href: "https://linkedin.com",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
      </svg>
    ),
  },
  {
    name: "YouTube",
    href: "https://youtube.com",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
];

const FOCUS =
  "rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

/**
 * Footer minimalis LMI Event — bersih, proporsional, dan konsisten di seluruh halaman publik.
 */
export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-white/10 bg-brand-800 text-white/75">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Bagian utama: Brand & 3 kolom navigasi ringkas */}
        <div className="grid grid-cols-1 gap-10 py-12 sm:py-14 lg:grid-cols-12 lg:gap-12">
          {/* Identitas Brand + Sosial Media */}
          <div className="space-y-5 lg:col-span-5">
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

            <p className="max-w-xs text-sm leading-relaxed text-white/70">
              Grab Your Next Exciting Moments
            </p>

            <ul className="flex flex-wrap items-center gap-2 pt-1" aria-label="Media sosial LMI Event">
              {SOCIAL_LINKS.map((soc) => (
                <li key={soc.name}>
                  <a
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={soc.name}
                    title={soc.name}
                    className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/8 text-white/70 transition hover:bg-gold hover:text-brand-900 ${FOCUS}`}
                  >
                    {soc.icon}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* 3 Kolom Navigasi Minimalis */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            {LINK_COLUMNS.map((group) => (
              <nav key={group.title} aria-label={group.title} className="space-y-3.5">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-gold">
                  {group.title}
                </h3>
                <ul className="space-y-2.5">
                  {group.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className={`inline-block text-sm text-white/75 transition-colors hover:text-white hover:underline hover:decoration-gold hover:decoration-2 hover:underline-offset-4 ${FOCUS}`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Baris Hak Cipta Minimalis */}
        <div className="flex flex-col items-center justify-between gap-2 border-t border-white/10 py-6 text-xs text-white/50 sm:flex-row">
          <p>{BRAND.copyright}</p>
          <p>Dikelola oleh Lembaga Manajemen Infaq (LMI)</p>
        </div>
      </div>
    </footer>
  );
}
