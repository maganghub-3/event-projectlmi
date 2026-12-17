"use client";

import { Suspense, useState, useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import Icon from "./Icon";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import {
  clearSession,
  getSessionSnapshot,
  subscribeSession,
  userInitials,
} from "@/lib/session";
import { authFetch, clearToken, getToken } from "@/lib/authClient";
import { getHomePath } from "@/lib/auth-utils";

const getServerSessionSnapshot = () => null;

const NAV_LINKS = [
  { id: "event",        label: "Event" },
  { id: "explore",      label: "Explore", href: "/explore" },
  { id: "blog",         label: "Blog & Berita" },
  { id: "hubungi-kami", label: "Hubungi Kami", href: "/hubungi-kami" },
];

function NavbarFallback() {
  return (
    <>
      <header className="fixed top-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5"
            aria-label="LMI Event - Beranda"
          >
            <Image
              src="/images/LMIbiru.png"
              alt="LMI Event - Lembaga Manajemen Infaq"
              width={256}
              height={124}
              loading="eager"
              className="h-auto w-24 sm:w-28"
            />
          </Link>
        </div>
      </header>
      <div className="h-20 shrink-0" aria-hidden="true" />
    </>
  );
}

export default function Navbar() {
  return (
    <Suspense fallback={<NavbarFallback />}>
      <NavbarContent />
    </Suspense>
  );
}

function NavbarContent() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const isHome = pathname === "/";
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [scrollActiveId, setScrollActiveId] = useState("");
  const indicatorRef                    = useRef(null);
  const navRef                          = useRef(null);
  const profileMenuRef                  = useRef(null);

  const sessionHomeHref = session ? getHomePath(session) : "/authentication/login";
  const sessionProfileHref = session?.roles?.includes("super_admin")
    ? "/dashboard-admin/pengaturan"
    : session?.roles?.includes("organizer")
      ? "/dashboard-eo/profil"
      : "/dashboard-user/profil";
  const sessionInitials = session ? userInitials(session.name || session.email, "U") : "";

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    const confirmed = await notify.confirm({
      title: "Keluar dari Akun?",
      text: "Anda akan keluar dari sesi ini dan diarahkan ke halaman login.",
      confirmText: "Ya, Keluar",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    if (getToken()) {
      await authFetch("/api/logout", { method: "POST" }).catch(() => null);
    }
    clearSession();
    clearToken();
    notify.toast("Berhasil keluar dari akun.");
    router.push("/authentication/login");
  };

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDocClick = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [profileMenuOpen]);

  // Jika di halaman explore / sub-kategori, blog, atau Hubungi Kami, aktifkan menu terkait; di home pakai scrollActiveId
  const activeId =
    pathname.startsWith("/explore") || pathname.startsWith("/sub-kategori")
      ? "explore"
      : pathname.startsWith("/blog")
      ? "blog"
      : pathname.startsWith("/hubungi-kami")
      ? "hubungi-kami"
      : scrollActiveId;

  // Kunci scroll halaman & dukung tombol Escape saat menu mobile layar penuh terbuka
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileMenuOpen]);

  // Lacak section aktif berdasarkan posisi scroll (hanya jika di home page)
  useEffect(() => {
    if (!isHome) return;

    let frame = null;

    const updateActive = () => {
      frame = null;
      // Garis acuan di 35% tinggi layar
      const line = window.innerHeight * 0.35;
      let current = "";

      const sectionLinks = NAV_LINKS.filter((item) => !item.href);

      sectionLinks.forEach(({ id }) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) {
          current = id;
        }
      });

      // Saat sudah mentok di dasar halaman, aktifkan menu section terakhir di landing
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      if (atBottom && sectionLinks.length > 0) {
        current = sectionLinks[sectionLinks.length - 1].id;
      }

      setScrollActiveId((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (frame === null) frame = requestAnimationFrame(updateActive);
    };

    updateActive();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isHome]);

  // Geser indicator ke tombol aktif
  useEffect(() => {
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    if (!nav || !indicator) return;
    const activeBtn = nav.querySelector(`[data-nav="${activeId}"]`);
    if (!activeBtn) {
      indicator.style.opacity = "0";
      return;
    }
    const { offsetLeft, offsetWidth } = activeBtn;
    indicator.style.opacity = "1";
    indicator.style.left  = `${offsetLeft}px`;
    indicator.style.width = `${offsetWidth}px`;
  }, [activeId]);

  return (
    <>
      
      {/* 2. MAIN NAVBAR & HEADER (fixed penuh agar tidak ikut bergeser saat scroll mobile) */}
      <header className="fixed top-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 transform:[translate3d(0,0,0)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          
          {/* Logo Brand */}
          <a
            href={isHome ? "#beranda" : "/"}
            onClick={() => {
              if (isHome) setScrollActiveId("");
            }}
            className="flex items-center gap-2.5 group"
            aria-label="LMI Event - Beranda"
          >
            <Image
              src="/images/LMIbiru.png"
              alt="LMI Event - Lembaga Manajemen Infaq"
              width={256}
              height={124}
              loading="eager"
              className="h-auto w-24 sm:w-28 transition-transform group-hover:scale-105"
            />
          </a>

          {/* Desktop Nav Links */}
          <nav ref={navRef} className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1.5 rounded-full border border-slate-200/70 text-sm font-semibold relative">
            {/* Sliding pill indicator */}
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="absolute top-1.5 h-[calc(100%-12px)] rounded-full bg-white shadow-sm border border-slate-200/60 transition-all duration-300 ease-out pointer-events-none"
            />
            {NAV_LINKS.map(({ id, label, href }) => {
              const targetHref = href || (isHome ? `#${id}` : `/#${id}`);
              const cls = `group relative z-10 px-4 py-2 rounded-full transition-colors duration-200 ${
                activeId === id
                  ? "text-slate-900 font-bold"
                  : "text-brand-600 hover:text-[#ffaa22]"
              }`;
              const underline = (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 h-0.5 rounded-full bg-brand-600 transition-all duration-200 ${
                    activeId === id
                      ? "w-4 opacity-100"
                      : "w-0 opacity-0 group-hover:w-4 group-hover:opacity-100"
                  }`}
                />
              );

              if (href) {
                return (
                  <Link
                    key={id}
                    href={targetHref}
                    data-nav={id}
                    className={cls}
                  >
                    {label}
                    {underline}
                  </Link>
                );
              }

              return (
                <a
                  key={id}
                  href={targetHref}
                  data-nav={id}
                  onClick={() => setScrollActiveId(id)}
                  className={cls}
                >
                  {label}
                  {underline}
                </a>
              );
            })}
          </nav>

          {/* Action Buttons */}
          <div className="hidden sm:flex items-center gap-3">
            {session ? (
              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white pl-1.5 pr-3 py-1.5 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-700 cursor-pointer"
                  title="Menu Akun"
                >
                  {session.avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={session.avatarUrl}
                      alt={session.name || "Profil"}
                      className="h-8 w-8 rounded-full object-cover ring-2 ring-brand-100"
                    />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white">
                      {sessionInitials}
                    </span>
                  )}
                  <span className="max-w-28 truncate">{session.name || "Akun Saya"}</span>
                  <Icon
                    name="chevronDown"
                    className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                      profileMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-13 z-50 w-56 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl"
                  >
                    <div className="border-b border-slate-100 px-3 py-2.5">
                      <p className="truncate text-xs font-extrabold text-slate-900">
                        {session.name || "Akun Saya"}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {session.email}
                      </p>
                    </div>

                    <div className="py-1">
                      <Link
                        href={sessionHomeHref}
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-brand-700"
                      >
                        <Icon name="dashboard" className="h-4 w-4 text-slate-400" />
                        <span>Dashboard Akun</span>
                      </Link>
                      <Link
                        href={sessionProfileHref}
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-brand-700"
                      >
                        <Icon name="users" className="h-4 w-4 text-slate-400" />
                        <span>Profil &amp; Pengaturan</span>
                      </Link>
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                      >
                        <Icon name="logout" className="h-4 w-4" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Button
                href="/authentication/login"
                variant="primary"
                className="bg-[#ffaa22] hover:bg-gold-400 text-white font-bold"
              >
                Masuk
              </Button>
            )}
          </div>

          {/* Mobile Hamburger Button */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              className="p-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition cursor-pointer"
              aria-label="Menu navigasi"
            >
              <Icon name={mobileMenuOpen ? "close" : "menu"} className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>
      <div className="h-20 shrink-0" aria-hidden="true" />

      {/* Full-Screen Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi mobile"
          className="fixed inset-0 z-50 flex h-dvh w-full flex-col bg-white md:hidden"
        >
          {/* Header Menu Full-Screen */}
          <div className="flex h-20 shrink-0 items-center justify-between border-b border-slate-100 px-5">
            <a
              href={isHome ? "#beranda" : "/"}
              onClick={() => {
                setMobileMenuOpen(false);
                if (isHome) setScrollActiveId("");
              }}
              className="flex items-center gap-2.5"
              aria-label="LMI Event - Beranda"
            >
              <Image
                src="/images/LMIbiru.png"
                alt="LMI Event - Lembaga Manajemen Infaq"
                width={256}
                height={124}
                className="h-auto w-24"
              />
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu navigasi"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition hover:bg-slate-200 cursor-pointer"
            >
              <Icon name="close" className="h-6 w-6" />
            </button>
          </div>

          {/* Daftar Menu Utama (mengisi ruang penuh layar) */}
          <nav
            aria-label="Navigasi utama mobile"
            className="flex-1 overflow-y-auto px-5 py-6 animate-fade-up"
          >
            <p className="px-3 text-xs font-bold uppercase tracking-wider text-slate-600">
              Menu Utama
            </p>
            <div className="mt-3 space-y-1.5">
              {NAV_LINKS.map(({ id, label, href }) => {
                const isActive = activeId === id;
                const itemCls = `flex min-h-13.5 items-center justify-between rounded-2xl px-4 text-base font-bold transition ${
                  isActive
                    ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200/80"
                    : "text-slate-800 hover:bg-slate-50"
                }`;
                const arrow = (
                  <Icon
                    name="arrowRight"
                    className={`h-4 w-4 ${
                      isActive ? "text-brand-600" : "text-slate-300"
                    }`}
                  />
                );

                if (href) {
                  return (
                    <Link
                      key={id}
                      href={href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={itemCls}
                    >
                      <span>{label}</span>
                      {arrow}
                    </Link>
                  );
                }

                return (
                  <a
                    key={id}
                    href={isHome ? `#${id}` : `/#${id}`}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setScrollActiveId(id);
                    }}
                    className={itemCls}
                  >
                    <span>{label}</span>
                    {arrow}
                  </a>
                );
              })}
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="px-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                Lainnya
              </p>
              <div className="mt-2.5 space-y-1">
                <Link
                  href="/tentang-kami"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-11.5 items-center justify-between rounded-xl px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-brand-700"
                >
                  <span>Tentang Kami</span>
                  <Icon name="arrowRight" className="h-4 w-4 text-slate-300" />
                </Link>
                <Link
                  href="/penyelenggara/daftar"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-11.5 items-center justify-between rounded-xl px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-brand-700"
                >
                  <span>Daftar Jadi Penyelenggara</span>
                  <Icon name="arrowRight" className="h-4 w-4 text-slate-300" />
                </Link>
              </div>
            </div>
          </nav>

          {/* Footer Aksi di Bawah Layar */}
          <div className="shrink-0 space-y-2.5 border-t border-slate-100 bg-slate-50/80 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {session ? (
              <div className="space-y-2">
                <Link
                  href={sessionHomeHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs transition hover:border-brand-300"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {session.avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={session.avatarUrl}
                        alt={session.name || "Profil"}
                        className="h-10 w-10 rounded-full object-cover shrink-0 ring-2 ring-brand-100"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-extrabold text-white">
                        {sessionInitials}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-slate-900">
                        {session.name || "Akun Saya"}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        Buka Dashboard Akun
                      </p>
                    </div>
                  </div>
                  <Icon name="arrowRight" className="h-4 w-4 text-brand-600 shrink-0" />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
                >
                  <Icon name="logout" className="h-4 w-4" />
                  <span>Keluar dari Akun</span>
                </button>
              </div>
            ) : (
              <Button
                href="/authentication/login"
                variant="ghost"
                rounded="2xl"
                size="lg"
                fullWidth
                onClick={() => setMobileMenuOpen(false)}
                className="bg-[#ffaa22] hover:bg-gold-600 text-slate-900 hover:text-slate-950 font-bold shadow-sm"
              >
                Masuk / Daftar Akun
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
